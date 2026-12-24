"use client";

const buttonClass =
	"rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50";

// "Showing 21–40 of 57" with Previous / Next buttons.
export function Pagination({ page, limit, total, onPageChange, disabled }) {
	const pages = Math.max(1, Math.ceil(total / limit));
	if (total === 0) return null;
	const from = (page - 1) * limit + 1;
	const to = Math.min(page * limit, total);

	return (
		<div className="flex flex-wrap items-center justify-between gap-3 text-sm">
			<p className="text-zinc-500">
				Showing {from}–{to} of {total}
			</p>
			<div className="flex items-center gap-2">
				<button
					type="button"
					onClick={() => onPageChange(page - 1)}
					disabled={disabled || page <= 1}
					className={buttonClass}
				>
					Previous
				</button>
				<span className="text-zinc-500">
					Page {page} of {pages}
				</span>
				<button
					type="button"
					onClick={() => onPageChange(page + 1)}
					disabled={disabled || page >= pages}
					className={buttonClass}
				>
					Next
				</button>
			</div>
		</div>
	);
}
