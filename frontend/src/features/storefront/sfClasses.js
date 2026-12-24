// Class names for storefront pieces. They read the theme's CSS variables
// (set by StoreShell), so the same markup looks right under every theme.
export const sf = {
	heading: "[font-family:var(--sf-font-heading)] tracking-tight",
	muted: "text-[var(--sf-muted)]",
	border: "border-[var(--sf-border)]",
	surface: "bg-[var(--sf-surface)]",
	frame: "overflow-hidden rounded-[var(--sf-radius)] bg-[var(--sf-surface)]",
	button:
		"sf-btn inline-flex items-center justify-center rounded-[var(--sf-btn-radius)] bg-[var(--sf-primary)] px-6 py-3 text-sm font-medium text-[var(--sf-on-primary)] transition-opacity hover:opacity-90 disabled:opacity-50",
	link: "underline-offset-4 hover:underline",
	container: "mx-auto w-full max-w-6xl px-4 sm:px-6",
};
