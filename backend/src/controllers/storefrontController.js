import {
	getPublicStore,
	getPublicProduct,
	getPublicCategory,
	getStorePreview,
	getAppearance,
	saveAppearance,
	getTheme,
	saveTheme,
	getPublicShell,
} from "../services/storefrontService.js";
import { validateHome } from "../validators/home.js";
import { discardHomeDraft, getHomeForSeller, publishHome, saveHomeDraft } from "../services/homeService.js";
import { validateAppearance } from "../validators/appearance.js";
import { validateTheme } from "../validators/theme.js";
import { publicPostBySlug, publicPosts } from "../services/blogService.js";
import { filterProducts, parseFilters } from "../services/productFilterService.js";
import { uploadImage } from "../services/imageService.js";
import { bannerFolder } from "../services/storefrontService.js";

// Home page editor: { live, draft } (draft is null when nothing is unpublished).
export async function getHome(req, res) {
	res.json(await getHomeForSeller(req.user.storeId));
}

export async function saveDraft(req, res) {
	const v = validateHome(req.body);
	if (!v.ok) return res.status(400).json({ error: { message: v.message } });
	res.json({ draft: await saveHomeDraft(req.user.storeId, v.data) });
}

export async function publish(req, res) {
	res.json({ live: await publishHome(req.user.storeId), draft: null });
}

export async function discardDraft(req, res) {
	await discardHomeDraft(req.user.storeId);
	res.json({ draft: null });
}

// Same data as the public home page, but with the draft layout.
export async function preview(req, res) {
	res.set("Cache-Control", "no-store");
	res.json(await getStorePreview(req.user.storeId));
}

export async function publicStore(req, res) {
	const data = await getPublicStore(String(req.params.slug).toLowerCase());
	res.json(data);
}

export async function publicProduct(req, res) {
	const data = await getPublicProduct(
		String(req.params.slug).toLowerCase(),
		req.params.id,
	);
	res.json(data);
}

export async function getAppearanceHandler(req, res) {
	res.json(await getAppearance(req.user.storeId));
}

export async function saveAppearanceHandler(req, res) {
	const v = validateAppearance(req.body ?? {});
	if (!v.ok) return res.status(400).json({ error: { message: v.message } });
	res.json(await saveAppearance(req.user.storeId, v.data));
}

export async function uploadBannerImageHandler(req, res) {
	if (!req.file) {
		return res.status(400).json({ error: { message: "Choose an image" } });
	}
	const { url } = await uploadImage(
		req.file.buffer,
		bannerFolder(req.user.storeId),
	);
	res.status(201).json({ url });
}
export async function publicCategory(req, res) {
	const data = await getPublicCategory(
		String(req.params.slug).toLowerCase(),
		String(req.params.categorySlug).toLowerCase(),
	);
	res.json(data);
}

export async function getThemeHandler(req, res) {
	res.json({ theme: await getTheme(req.user.storeId) });
}

export async function saveThemeHandler(req, res) {
	const v = validateTheme(req.body);
	if (!v.ok) return res.status(400).json({ error: { message: v.message } });
	res.json(await saveTheme(req.user.storeId, v.data));
}

// Public: all products with search, filters, sort, paging and filter counts.
export async function publicProducts(req, res) {
	const slug = String(req.params.slug).toLowerCase();
	const [shell, result] = await Promise.all([getPublicShell(slug), filterProducts(slug, parseFilters(req.query))]);
	res.json({ ...shell, ...result });
}

export async function publicBlog(req, res) {
	const page = Math.max(1, Number(req.query.page) || 1);
	res.json(await publicPosts(String(req.params.slug).toLowerCase(), { page, limit: 12 }));
}

export async function publicBlogPost(req, res) {
	const post = await publicPostBySlug(String(req.params.slug).toLowerCase(), String(req.params.postSlug).toLowerCase());
	res.json({ post });
}
