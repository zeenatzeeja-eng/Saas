import sanitizeHtml from "sanitize-html";

// Sirf wahi tags jo Tiptap starter kit + link se bante hain.
const OPTIONS = {
	allowedTags: [
		"p",
		"br",
		"strong",
		"em",
		"u",
		"s",
		"h1",
		"h2",
		"h3",
		"ul",
		"ol",
		"li",
		"blockquote",
		"a",
		"img",
	],
	allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"] },
	allowedSchemes: ["http", "https", "mailto"],
	// Images only from https (e.g. the store's media library on Cloudinary).
	allowedSchemesByTag: { img: ["https"] },
	transformTags: {
		a: sanitizeHtml.simpleTransform("a", {
			rel: "nofollow noopener",
			target: "_blank",
		}),
	},
};

export function cleanDescription(html) {
	return sanitizeHtml(html, OPTIONS).trim();
}
