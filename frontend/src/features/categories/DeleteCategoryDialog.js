"use client";

import { useState } from "react";
import { deleteCategory } from "./categoriesApi";
import { Modal } from "./Modal";

export function DeleteCategoryDialog({ category, onDeleted, onClose }) {
	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);

	async function handleDelete() {
		if (submitting) return;
		setError("");
		setSubmitting(true);
		try {
			await deleteCategory(category.id);
			onDeleted(`"${category.name}" deleted`);
		} catch (err) {
			// Backend ka message (jaise "Delete or move its subcategories first") dikhao.
			setError(
				err.status
					? err.message
					: "Could not reach the server. Please try again.",
			);
			setSubmitting(false);
		}
	}

	return (
		<Modal title="Delete category" onClose={onClose}>
			<p className="mt-3 text-sm">
				Delete <strong>{category.name}</strong>? Its image will also be removed.
				This cannot be undone.
			</p>

			{error && (
				<p
					role="alert"
					className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
				>
					{error}
				</p>
			)}

			<div className="mt-5 flex justify-end gap-2">
				<button
					type="button"
					onClick={onClose}
					disabled={submitting}
					className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100"
				>
					Cancel
				</button>
				<button
					type="button"
					onClick={handleDelete}
					disabled={submitting}
					className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
				>
					{submitting ? "Deleting..." : "Delete"}
				</button>
			</div>
		</Modal>
	);
}
