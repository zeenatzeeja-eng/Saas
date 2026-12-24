// Styling for sanitized HTML (pages, product descriptions).
// Written with Tailwind arbitrary variants, so no typography plugin is needed.
export const richTextClass =
	"break-words text-[15px] leading-7 text-current " +
	"[&_h1]:mt-10 [&_h1]:text-2xl [&_h1]:font-semibold [&_:is(h1,h2,h3)]:[font-family:var(--sf-font-heading,inherit)] " +
	"[&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold " +
	"[&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-medium " +
	"[&_p]:my-4 " +
	"[&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 " +
	"[&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 " +
	"[&_li]:my-1 " +
	"[&_strong]:font-semibold " +
	"[&_img]:my-6 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-[var(--sf-radius,12px)] " +
	"[&_a]:underline [&_a]:underline-offset-4 " +
	"[&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-current/30 [&_blockquote]:pl-4 [&_blockquote]:italic";
