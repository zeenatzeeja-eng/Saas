import { randomInt } from "node:crypto";

const MAX_BASE_LENGTH = 40;

export function slugify(name) {
	return name
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, MAX_BASE_LENGTH)
		.replace(/-+$/, "");
}

export function buildSlug(name) {
	const base = slugify(name) || "store";
	return `${base}-${randomInt(1000, 10000)}`;
}
