"use client";

import { useEffect } from "react";
import { cx } from "./cx";

// Closes on Escape and locks page scroll while open.
function useOverlay(onClose) {
	useEffect(() => {
		function onKey(e) {
			if (e.key === "Escape") onClose();
		}
		window.addEventListener("keydown", onKey);
		const previous = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		return () => {
			window.removeEventListener("keydown", onKey);
			document.body.style.overflow = previous;
		};
	}, [onClose]);
}

export function Modal({ title, description, onClose, children, footer, size = "md" }) {
	useOverlay(onClose);
	return (
		<div
			role="dialog"
			aria-modal="true"
			aria-label={title}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
			className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4 backdrop-blur-[2px]"
		>
			<div
				className={cx(
					"flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl bg-white shadow-xl",
					size === "lg" ? "max-w-2xl" : "max-w-md",
				)}
			>
				<div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-5 py-4">
					<div>
						<h2 className="text-base font-semibold text-zinc-900">{title}</h2>
						{description && <p className="mt-0.5 text-sm text-zinc-500">{description}</p>}
					</div>
					<button
						type="button"
						onClick={onClose}
						aria-label="Close"
						className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
					>
						✕
					</button>
				</div>
				<div className="overflow-y-auto px-5 py-4">{children}</div>
				{footer && (
					<div className="flex justify-end gap-2 border-t border-zinc-100 bg-zinc-50 px-5 py-3">
						{footer}
					</div>
				)}
			</div>
		</div>
	);
}

// Panel that slides in from the right: used for editing one item in place.
export function Drawer({ title, description, onClose, children, footer, wide = false }) {
	useOverlay(onClose);
	return (
		<div
			role="dialog"
			aria-modal="true"
			aria-label={title}
			className="fixed inset-0 z-50 flex justify-end bg-zinc-900/40 backdrop-blur-[2px]"
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div
				className={cx(
					"flex h-full w-full flex-col bg-white shadow-2xl",
					wide ? "max-w-2xl" : "max-w-md",
				)}
			>
				<div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4">
					<div>
						<h2 className="text-base font-semibold text-zinc-900">{title}</h2>
						{description && <p className="mt-0.5 text-sm text-zinc-500">{description}</p>}
					</div>
					<button
						type="button"
						onClick={onClose}
						aria-label="Close"
						className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
					>
						✕
					</button>
				</div>
				<div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
				{footer && (
					<div className="flex justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-6 py-3">
						{footer}
					</div>
				)}
			</div>
		</div>
	);
}
