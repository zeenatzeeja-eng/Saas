// Big photos (Pexels, iStock, phone cameras) ko upload se pehle browser mein chhota karta hai,
// taake seller ko alag tool mein compress na karna pare. Server ki 2 MB limit waisi hi rehti hai.

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const IMAGE_ACCEPT = IMAGE_TYPES.join(",");

const SERVER_LIMIT = 2 * 1024 * 1024;
const TARGET = 1.8 * 1024 * 1024; // thori jagah chhor kar
// Vercel par ek request max 4.5 MB: jahan kai images ek saath jati hain wahan chhota target do.
const MAX_INPUT = 50 * 1024 * 1024;
const QUALITIES = [0.86, 0.78, 0.68];

function encode(canvas, type, quality) {
	return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function draw(bitmap, longest, fillWhite) {
	const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(bitmap.width * scale));
	canvas.height = Math.max(1, Math.round(bitmap.height * scale));
	const ctx = canvas.getContext("2d");
	if (fillWhite) {
		// JPEG mein transparency nahi hoti, warna transparent hissa kaala ho jata.
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
	}
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	return canvas;
}

function renamed(name, ext) {
	const base = (name || "image").replace(/\.[^.]+$/, "") || "image";
	return `${base}.${ext}`;
}

/**
 * Returns a File that fits the upload limit. Small images come back unchanged.
 * maxSide: the longest edge in pixels (e.g. 2400 for banners, 1000 for a logo).
 * maxBytes: size goal; lower it when several images go in one request.
 * Throws an Error with a friendly message when the file can't be used.
 */
export async function prepareImage(file, { maxSide = 2400, maxBytes = TARGET } = {}) {
	if (!IMAGE_TYPES.includes(file.type)) throw new Error("Only JPG, PNG or WebP images are allowed");
	if (file.size > MAX_INPUT) throw new Error("This image is over 50 MB. Please choose a smaller one.");

	let bitmap;
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	} catch {
		if (file.size <= SERVER_LIMIT) return file;
		throw new Error("This image could not be read. Please try another one.");
	}

	try {
		const longest = Math.max(bitmap.width, bitmap.height);
		if (longest <= maxSide && file.size <= maxBytes) return file;

		// WebP chhota hota hai aur transparency rakhta hai; jo browser WebP nahi bana sakta wahan JPEG.
		let type = "image/webp";
		const sides = [maxSide, Math.round(maxSide * 0.75), Math.round(maxSide * 0.55)];
		let best = null;
		for (const side of sides) {
			const canvas = draw(bitmap, Math.min(side, longest), type === "image/jpeg");
			for (const q of QUALITIES) {
				let blob = await encode(canvas, type, q);
				if (blob && type === "image/webp" && blob.type !== "image/webp") {
					type = "image/jpeg";
					blob = await encode(draw(bitmap, Math.min(side, longest), true), type, q);
				}
				if (!blob) continue;
				best = blob;
				if (blob.size <= maxBytes) {
					const ext = type === "image/webp" ? "webp" : "jpg";
					return new File([blob], renamed(file.name, ext), { type, lastModified: Date.now() });
				}
			}
		}
		if (best && best.size <= Math.min(SERVER_LIMIT, maxBytes * 1.1)) {
			return new File([best], renamed(file.name, type === "image/webp" ? "webp" : "jpg"), { type });
		}
		throw new Error("This image could not be made small enough. Please try another one.");
	} finally {
		bitmap.close?.();
	}
}

export function formatSize(bytes) {
	return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
