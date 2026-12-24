import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Order } from "../models/Order.js";
import { AppError } from "../utils/AppError.js";
import { syncCardOrder } from "./orderService.js";

const BCRYPT_COST = 12;
// Compared when the email is unknown, so timing does not reveal whether it exists.
const DUMMY_HASH = "$2b$12$eEnpmTEh.wB/o0IBVepPmudOoujIWe9jrpDkUlPe3LhIIeUNSIYum";

export const publicCustomer = (u) => ({ id: String(u._id), name: u.name, email: u.email });

export async function registerCustomer(store, { name, email, password }) {
	const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
	try {
		return await User.create({ name, email, passwordHash, role: "customer", storeId: store._id });
	} catch (err) {
		if (err.code === 11000) throw new AppError(409, "An account with this email already exists. Please log in.");
		throw err;
	}
}

export async function loginCustomer(store, { email, password }) {
	const user = await User.findOne({ emailScope: `store:${store._id}`, email }).select("+passwordHash");
	const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
	if (!user || !ok) throw new AppError(401, "Invalid email or password");
	if (user.status === "blocked") throw new AppError(403, "This account is blocked");
	return user;
}

export async function customerOrders(store, customerId, { page, limit }) {
	const filter = { storeId: store._id, customerId, status: { $ne: "awaiting_payment" } };
	const [items, total] = await Promise.all([
		Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
		Order.countDocuments(filter),
	]);
	return { items, total };
}

export async function customerOrder(store, customerId, id) {
	const order = mongoose.isValidObjectId(id)
		? await Order.findOne({ _id: id, storeId: store._id, customerId })
		: null;
	if (!order) throw new AppError(404, "Order not found");
	return syncCardOrder(order);
}

// Seller's customer list: accounts plus what each has spent (cancelled orders excluded).
export async function listCustomers({ storeId, q, page, limit }) {
	const filter = { role: "customer", storeId };
	if (q) {
		const rx = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
		filter.$or = [{ name: rx }, { email: rx }];
	}
	const [users, total] = await Promise.all([
		User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
		User.countDocuments(filter),
	]);
	const stats = await Order.aggregate([
		{
			$match: {
				storeId: new mongoose.Types.ObjectId(String(storeId)),
				customerId: { $in: users.map((u) => u._id) },
				status: { $nin: ["cancelled", "awaiting_payment"] },
			},
		},
		{ $group: { _id: "$customerId", orders: { $sum: 1 }, spent: { $sum: "$total" }, last: { $max: "$createdAt" } } },
	]);
	const byId = new Map(stats.map((s) => [String(s._id), s]));
	return {
		total,
		items: users.map((u) => {
			const s = byId.get(String(u._id));
			return {
				...publicCustomer(u),
				joinedAt: u.createdAt,
				orders: s?.orders ?? 0,
				spent: s?.spent ?? 0,
				lastOrderAt: s?.last ?? null,
			};
		}),
	};
}
