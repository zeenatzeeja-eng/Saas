import {
	createCategoryForStore,
	listCategoriesForStore,
	countProductsByCategory,
	findCategoryForStore,
	updateCategoryForStore,
	deleteCategoryForStore,
} from "../services/categoryService.js";

const publicCategory = (c) => ({
	id: c._id,
	name: c.name,
	slug: c.slug,
	parentId: c.parentId,
	image: c.image,
	isActive: c.isActive,
	sortOrder: c.sortOrder,
	createdAt: c.createdAt,
	updatedAt: c.updatedAt,
});

// Top-level categories, each with its subcategories in "children".
// productCount counts products placed directly in that category.
function buildTree(categories, counts = new Map()) {
	const nodes = categories.map((c) => ({
		...publicCategory(c),
		productCount: counts.get(String(c._id)) ?? 0,
		children: [],
	}));
	const byId = new Map(nodes.map((n) => [String(n.id), n]));
	const roots = [];
	for (const node of nodes) {
		const parent = node.parentId && byId.get(String(node.parentId));
		(parent ? parent.children : roots).push(node);
	}
	return roots;
}

export async function createCategory(req, res) {
	const category = await createCategoryForStore(
		req.user.storeId,
		req.body,
		req.file,
	);
	res.status(201).json({ category: publicCategory(category) });
}

export async function listCategories(req, res) {
	const [categories, counts] = await Promise.all([
		listCategoriesForStore(req.user.storeId),
		countProductsByCategory(req.user.storeId),
	]);
	res.json({ categories: buildTree(categories, counts) });
}

export async function getCategory(req, res) {
	const category = await findCategoryForStore(req.user.storeId, req.params.id);
	res.json({ category: publicCategory(category) });
}

export async function updateCategory(req, res) {
	const category = await updateCategoryForStore(
		req.user.storeId,
		req.params.id,
		req.body,
		req.file,
	);
	res.json({ category: publicCategory(category) });
}

export async function deleteCategory(req, res) {
	await deleteCategoryForStore(req.user.storeId, req.params.id);
	res.status(204).end();
}
