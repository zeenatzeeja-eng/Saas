"use client";

// Top bar on invoice pages (hidden when printing).
export function PrintBar({ backHref, backLabel = "Back" }) {
	return (
		<div className="mx-auto mb-6 flex w-full max-w-3xl items-center justify-between print:hidden">
			<a href={backHref} className="text-sm text-zinc-600 hover:underline">
				← {backLabel}
			</a>
			<button
				type="button"
				onClick={() => window.print()}
				className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
			>
				Print / Save as PDF
			</button>
		</div>
	);
}
