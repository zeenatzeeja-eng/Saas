import { Category } from "../models/Category.js";
import { Product, optionSlug } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";

// Storefront product filters.
//
// Rules a shopper expects:
// - Inside one filter, choices are OR (Nude OR Ruby).
// - Between filters, AND (shade AND price AND in stock).
// - Counts next to each choice ignore that filter's own ticks ("disjunctive" counts),
//   so ticking Nude does not make Ruby show 0.
// - Shade + Size + In stock must be true for the SAME variant (variants.keys).
//
// One aggregation with $facet returns the page of products, the total and every count.

const SORTS = {
	newest: { createdAt: -1, _id: -1 },
	price_asc: { price: 1, _id: 1 },
	price_desc: { price: -1, _id: 1 },
	name: { name: 1, _id: 1 },
};
const MAX_OPTION_GROUPS = 5;
const MAX_VALUES_PER_GROUP = 20;
const MAX_RUPEES = 10_000_000; // Rs 1 crore

const listParam = (raw) =>
	(Array.isArray(raw) ? raw : [raw])
		.filter((v) => typeof v === "string")
		.flatMap((v) => v.split(","))
		.map((v) => v.trim().toLowerCase().slice(0, 30))
		.filter(Boolean);

function rupeesParam(raw) {
	if (typeof raw !== "string" || raw.trim() === "") return null;
	const n = Number(raw);
	if (!Number.isFinite(n) || n < 0) return null;
	return Math.round(Math.min(n, MAX_RUPEES) * 100); // paisa
}

// Reads and cleans the URL query. Unknown keys are ignored; nothing raw reaches the database.
export function parseFilters(query) {
	const options = {};
	for (const [key, raw] of Object.entries(query)) {
		if (!key.startsWith("o.")) continue;
		const group = optionSlug(key.slice(2));
		const values = [...new Set(listParam(raw))].slice(0, MAX_VALUES_PER_GROUP);
		if (values.length && Object.keys(options).length < MAX_OPTION_GROUPS) options[group] = values;
	}
	let min = rupeesParam(query.min);
	let max = rupeesParam(query.max);
	if (min !== null && max !== null && min > max) [min, max] = [max, min];
	return {
		q: typeof query.q === "string" ? query.q.trim().slice(0, 80) : "",
		category: typeof query.category === "string" ? query.category.trim().toLowerCase().slice(0, 80) : "",
		min,
		max,
		sale: query.sale === "1",
		inStock: query.inStock === "1",
		options,
		sort: SORTS[query.sort] ? query.sort : "newest",
		page: Math.max(1, Math.min(500, Number(query.page) || 1)),
		limit: Math.min(48, Math.max(1, Number(query.limit) || 24)),
	};
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Mongo conditions for the filters, leaving out the ones named in `skip`
// ("category", "price", "sale", "stock", or an option group slug).
function conditions(f, categoryIds, skip = new Set()) {
	const and = [];
	if (!skip.has("category") && categoryIds) and.push({ categoryId: { $in: categoryIds } });
	if (f.q) and.push({ name: { $regex: escapeRegex(f.q), $options: "i" } });
	if (!skip.has("price")) {
		if (f.min !== null) and.push({ price: { $gte: f.min } });
		if (f.max !== null) and.push({ price: { $lte: f.max } });
	}
	if (!skip.has("sale") && f.sale) {
		and.push({ comparePrice: { $ne: null } }, { $expr: { $gt: ["$comparePrice", "$price"] } });
	}

	const groups = Object.entries(f.options).filter(([group]) => !skip.has(group));
	const wantStock = f.inStock && !skip.has("stock");
	if (groups.length) {
		// Every chosen option group must match on the same active variant (and be in stock if asked).
		and.push({
			variants: {
				$elemMatch: {
					isActive: true,
					...(wantStock ? { stock: { $gt: 0 } } : {}),
					$and: groups.map(([group, values]) => ({ keys: { $in: values.map((v) => `${group}:${v}`) } })),
				},
			},
		});
	} else if (wantStock) {
		and.push({ stock: { $gt: 0 } });
	}
	return and;
}

const matchOf = (and) => (and.length ? { $match: { $and: and } } : { $match: {} });

// Counts how many products have each variant key, after the given filters.
// Only variants that also match the other ticked option groups count, so a
// number always equals what the shopper gets by ticking that value.
function keyCountPipeline(and, f, skipGroup = null) {
	const others = Object.entries(f.options).filter(([group]) => group !== skipGroup);
	return [
		matchOf(and),
		{ $unwind: "$variants" },
		{
			$match: {
				"variants.isActive": true,
				...(f.inStock ? { "variants.stock": { $gt: 0 } } : {}),
				...(others.length
					? { $and: others.map(([group, values]) => ({ "variants.keys": { $in: values.map((v) => `${group}:${v}`) } })) }
					: {}),
			},
		},
		{ $unwind: "$variants.keys" },
		{ $group: { _id: { key: "$variants.keys", product: "$_id" } } },
		{ $group: { _id: "$_id.key", count: { $sum: 1 } } },
	];
}

function toCard(p) {
	return {
		id: String(p._id),
		name: p.name,
		slug: p.slug,
		price: p.price,
		comparePrice: p.comparePrice ?? null,
		image: p.images?.[0]?.url ?? null,
		inStock: p.stock > 0,
	};
}

// Public: search, filter, sort and count products of one store.
export async function filterProducts(slug, f) {
	const store = await Store.findOne({ slug, status: "active" }).select("_id");
	if (!store) throw new AppError(404, "Store not found");

	// Only products in visible categories are shown.
	const cats = await Category.find({ storeId: store._id, isActive: true })
		.sort({ sortOrder: 1, name: 1 })
		.select("name slug parentId image")
		.lean();
	const visibleIds = cats.map((c) => c._id);
	const topOf = new Map(cats.map((c) => [String(c._id), String(c.parentId ?? c._id)]));

	let chosen = null;
	let categoryIds = null;
	if (f.category) {
		chosen = cats.find((c) => c.slug === f.category);
		if (!chosen) throw new AppError(404, "Category not found");
		categoryIds = [chosen._id, ...cats.filter((c) => String(c.parentId) === String(chosen._id)).map((c) => c._id)];
	}

	const base = { storeId: store._id, isActive: true, categoryId: { $in: visibleIds } };
	const all = conditions(f, categoryIds);
	const optionGroups = Object.keys(f.options);

	const facets = {
		products: [
			matchOf(all),
			{ $sort: SORTS[f.sort] },
			{ $skip: (f.page - 1) * f.limit },
			{ $limit: f.limit },
			{ $project: { name: 1, slug: 1, price: 1, comparePrice: 1, stock: 1, images: { $slice: ["$images", 1] } } },
		],
		total: [matchOf(all), { $count: "n" }],
		categories: [
			matchOf(conditions(f, categoryIds, new Set(["category"]))),
			{ $group: { _id: "$categoryId", count: { $sum: 1 } } },
		],
		price: [
			matchOf(conditions(f, categoryIds, new Set(["price"]))),
			{ $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } },
		],
		sale: [
			matchOf([
				...conditions(f, categoryIds, new Set(["sale"])),
				{ comparePrice: { $ne: null } },
				{ $expr: { $gt: ["$comparePrice", "$price"] } },
			]),
			{ $count: "n" },
		],
		stock: [matchOf([...conditions(f, categoryIds, new Set(["stock"])), { stock: { $gt: 0 } }]), { $count: "n" }],
		// Counts for option groups the shopper has not ticked yet.
		keys: keyCountPipeline(all, f),
		// Option names and values as the seller typed them (for labels).
		labels: [
			{ $unwind: "$options" },
			{ $unwind: "$options.values" },
			{ $group: { _id: { name: "$options.name", value: "$options.values" } } },
		],
	};
	// Each ticked group gets its own counts, ignoring only its own ticks.
	optionGroups.forEach((group, i) => {
		facets[`group${i}`] = keyCountPipeline(conditions(f, categoryIds, new Set([group])), f, group);
	});

	const [r] = await Product.aggregate([{ $match: base }, { $facet: facets }]);

	// Category counts roll up into their top-level category.
	const catCount = new Map();
	for (const row of r.categories) {
		const top = topOf.get(String(row._id));
		if (top) catCount.set(top, (catCount.get(top) ?? 0) + row.count);
	}

	// Option groups: labels from the seller's own spelling, counts from the right facet.
	const counts = new Map(r.keys.map((k) => [k._id, k.count]));
	optionGroups.forEach((group, i) => {
		for (const k of r[`group${i}`]) if (k._id.startsWith(`${group}:`)) counts.set(k._id, k.count);
		// Ticked values with no matches still show (as 0) so they can be unticked.
		for (const k of counts.keys()) if (k.startsWith(`${group}:`) && !r[`group${i}`].some((x) => x._id === k)) counts.set(k, 0);
	});
	const groupsMap = new Map();
	for (const { _id } of r.labels) {
		const group = optionSlug(_id.name);
		const value = String(_id.value).trim();
		const key = `${group}:${value.toLowerCase()}`;
		if (!groupsMap.has(group)) groupsMap.set(group, { key: group, name: _id.name, values: new Map() });
		const g = groupsMap.get(group);
		if (!g.values.has(key)) {
			g.values.set(key, {
				value,
				key: value.toLowerCase(),
				count: counts.get(key) ?? 0,
				selected: (f.options[group] ?? []).includes(value.toLowerCase()),
			});
		}
	}
	const options = [...groupsMap.values()]
		.map((g) => ({
			key: g.key,
			name: g.name,
			values: [...g.values.values()].filter((v) => v.count > 0 || v.selected).sort((a, b) => a.value.localeCompare(b.value)),
		}))
		.filter((g) => g.values.length > 0)
		.sort((a, b) => a.name.localeCompare(b.name));

	return {
		category: chosen ? { name: chosen.name, slug: chosen.slug, image: chosen.image ?? null } : null,
		products: r.products.map(toCard),
		total: r.total[0]?.n ?? 0,
		page: f.page,
		limit: f.limit,
		facets: {
			categories: cats
				.filter((c) => !c.parentId)
				.map((c) => ({ name: c.name, slug: c.slug, count: catCount.get(String(c._id)) ?? 0 })),
			price: r.price[0] ? { min: r.price[0].min, max: r.price[0].max } : null,
			sale: r.sale[0]?.n ?? 0,
			inStock: r.stock[0]?.n ?? 0,
			options,
		},
		applied: {
			q: f.q,
			category: f.category,
			min: f.min,
			max: f.max,
			sale: f.sale,
			inStock: f.inStock,
			options: f.options,
			sort: f.sort,
		},
	};
}

// One-time fill of variant filter tags for products saved before filters existed.
export async function backfillVariantKeys() {
	const stale = await Product.find({ "variants.0": { $exists: true }, "variants.keys.0": { $exists: false } }).limit(500);
	for (const p of stale) await p.save();
	return stale.length;
}
