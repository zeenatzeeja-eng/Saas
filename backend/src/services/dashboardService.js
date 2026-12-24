import { Category } from "../models/Category.js";
import mongoose from "mongoose";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";
import { LOW_STOCK } from "./productService.js";

// Dashboard ke numbers ek hi store ke liye. Revenue = cancelled ke ilawa sab orders ka total.
export async function getDashboardSummary({ storeId }) {
	const [
		productsCount,
		activeProductsCount,
		outOfStockCount,
		lowStockCount,
		categoriesCount,
		orderRows,
	] = await Promise.all([
		Product.countDocuments({ storeId }),
		Product.countDocuments({ storeId, isActive: true }),
		Product.countDocuments({ storeId, stock: 0 }),
		Product.countDocuments({ storeId, stock: { $gt: 0, $lte: LOW_STOCK } }),
		Category.countDocuments({ storeId }),
		Order.aggregate([
			{ $match: { storeId: new mongoose.Types.ObjectId(String(storeId)) } },
			// Sales are net of refunds.
			{ $group: { _id: "$status", count: { $sum: 1 }, total: { $sum: { $subtract: ["$total", { $ifNull: ["$return.refundAmount", 0] }] } } } },
		]),
	]);
	const byStatus = Object.fromEntries(orderRows.map((r) => [r._id, r]));
	const live = orderRows.filter((r) => r._id !== "cancelled");

	return {
		productsCount,
		activeProductsCount,
		outOfStockCount,
		lowStockCount,
		categoriesCount,
		ordersCount: live.reduce((n, r) => n + r.count, 0),
		revenue: live.reduce((n, r) => n + r.total, 0),
		needsAttention: {
			newOrders: byStatus.pending?.count ?? 0,
			ordersToShip: byStatus.accepted?.count ?? 0,
			abandonedCarts: 0,
		},
	};
}
