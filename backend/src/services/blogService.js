import mongoose from "mongoose";
import { BlogPost } from "../models/BlogPost.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { cleanDescription } from "../utils/sanitizeDescription.js";
import { slugify } from "../utils/slug.js";

export const publicPost = (p, withContent = true) => ({
	id: String(p._id),
	title: p.title,
	slug: p.slug,
	excerpt: p.excerpt,
	...(withContent ? { content: p.content } : {}),
	coverImage: p.coverImage,
	published: p.published,
	publishedAt: p.publishedAt,
	updatedAt: p.updatedAt,
});

function prepare(data) {
	const slug = slugify(data.slug || data.title);
	if (!slug) throw new AppError(400, "Post URL can only use letters, numbers and dashes");
	return {
		title: data.title,
		slug,
		excerpt: data.excerpt,
		content: cleanDescription(data.content).slice(0, 50000),
		coverImage: data.coverImage || null,
		published: data.published,
	};
}

async function save(post) {
	try {
		await post.save();
	} catch (err) {
		if (err.code === 11000) throw new AppError(409, "Another post already uses this URL");
		throw err;
	}
	return post;
}

export async function listPosts(storeId) {
	return BlogPost.find({ storeId }).sort({ updatedAt: -1 }).select("-content");
}

export async function getPost(storeId, id) {
	const post = mongoose.isValidObjectId(id) ? await BlogPost.findOne({ _id: id, storeId }) : null;
	if (!post) throw new AppError(404, "Post not found");
	return post;
}

export async function createPost(storeId, data) {
	const clean = prepare(data);
	return save(new BlogPost({ ...clean, storeId, publishedAt: clean.published ? new Date() : null }));
}

export async function updatePost(storeId, id, data) {
	const post = await getPost(storeId, id);
	const clean = prepare(data);
	// First time it goes live keeps that date; unpublishing keeps it too.
	if (clean.published && !post.publishedAt) post.publishedAt = new Date();
	post.set(clean);
	return save(post);
}

export async function deletePost(storeId, id) {
	const post = await getPost(storeId, id);
	await post.deleteOne();
}

async function activeStore(slug) {
	const store = await Store.findOne({ slug, status: "active" }).select("_id");
	if (!store) throw new AppError(404, "Store not found");
	return store;
}

export async function publicPosts(slug, { page, limit }) {
	const store = await activeStore(slug);
	const filter = { storeId: store._id, published: true };
	const [items, total] = await Promise.all([
		BlogPost.find(filter).sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).select("-content"),
		BlogPost.countDocuments(filter),
	]);
	return { posts: items.map((p) => publicPost(p, false)), total, page, limit };
}

export async function publicPostBySlug(slug, postSlug) {
	const store = await activeStore(slug);
	const post = await BlogPost.findOne({ storeId: store._id, slug: postSlug, published: true });
	if (!post) throw new AppError(404, "Post not found");
	return publicPost(post);
}
