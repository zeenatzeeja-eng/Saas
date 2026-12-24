"use client";

import { useEffect, useState } from "react";
import { createCategory, updateCategory } from "./categoriesApi";
import { Modal } from "./Modal";
import { IMAGE_ACCEPT, prepareImage } from "@/lib/prepareImage";


const inputClass =
	"w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60";

// category null = naya banana, warna edit.
export function CategoryForm({
	category,
	parents,
	defaultParentId = "",
	onSaved,
	onClose,
}) {
	const isEdit = Boolean(category);
	const hasChildren = isEdit && category.children.length > 0;
	const parentOptions = parents.filter((p) => p.id !== category?.id);

	const [name, setName] = useState(category?.name ?? "");
	const [parentId, setParentId] = useState(
		category?.parentId ?? defaultParentId,
	);
	const [sortOrder, setSortOrder] = useState(category?.sortOrder ?? 0);
	const [isActive, setIsActive] = useState(category?.isActive ?? true);
	const [file, setFile] = useState(null);
	const [previewUrl, setPreviewUrl] = useState("");
	const [inputKey, setInputKey] = useState(0); // file input ko reset karne ke liye
	const [removeImage, setRemoveImage] = useState(false);
	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);

	// Preview ka temporary URL badalne ya band hone par free karo.
	useEffect(() => {
		return () => {
			if (previewUrl) URL.revokeObjectURL(previewUrl);
		};
	}, [previewUrl]);

	const shownImage = previewUrl || (!removeImage && category?.image) || "";

	async function handleFile(e) {
		const picked = e.target.files?.[0];
		if (!picked) return;
		setError("");
		try {
			const ready = await prepareImage(picked, { maxSide: 1400 });
			setFile(ready);
			setPreviewUrl(URL.createObjectURL(ready));
			setRemoveImage(false);
		} catch (err) {
			setError(err.message);
			setInputKey((k) => k + 1);
		}
	}

	function handleRemoveImage() {
		if (file) {
			// Abhi chuni hui file hatao, purani image waisi hi rahegi.
			setFile(null);
			setPreviewUrl("");
			setInputKey((k) => k + 1);
		} else {
			setRemoveImage(true);
		}
	}

	async function handleSubmit(e) {
		e.preventDefault();
		if (submitting) return;
		setError("");

		const trimmed = name.trim();
		if (trimmed.length < 2) {
			setError("Name must be at least 2 characters");
			return;
		}
		const order = Number(sortOrder);
		if (!Number.isInteger(order) || order < 0 || order > 9999) {
			setError("Sort order must be a whole number from 0 to 9999");
			return;
		}

		const body = new FormData();
		body.append("name", trimmed);
		body.append("sortOrder", String(order));
		body.append("isActive", String(isActive));
		// Edit mein khali parentId ka matlab "top-level".
		if (isEdit || parentId) body.append("parentId", parentId);
		if (file) body.append("image", file);
		else if (removeImage) body.append("removeImage", "true");

		setSubmitting(true);
		try {
			if (isEdit) await updateCategory(category.id, body);
			else await createCategory(body);
			onSaved(isEdit ? "Category updated" : "Category created");
		} catch (err) {
			setError(
				err.status
					? err.message
					: "Could not reach the server. Please try again.",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<Modal title={isEdit ? "Edit category" : "Add category"} onClose={onClose}>
			<form onSubmit={handleSubmit} className="mt-4 space-y-4">
				<div>
					<label
						htmlFor="category-name"
						className="mb-1 block text-sm font-medium"
					>
						Name
					</label>
					<input
						id="category-name"
						type="text"
						required
						minLength={2}
						maxLength={80}
						value={name}
						onChange={(e) => setName(e.target.value)}
						disabled={submitting}
						placeholder="Face Care"
						className={inputClass}
					/>
				</div>

				<div>
					<label
						htmlFor="category-parent"
						className="mb-1 block text-sm font-medium"
					>
						Parent category
					</label>
					<select
						id="category-parent"
						value={parentId}
						onChange={(e) => setParentId(e.target.value)}
						disabled={submitting || hasChildren}
						className={inputClass}
					>
						<option value="">No parent (top-level)</option>
						{parentOptions.map((p) => (
							<option key={p.id} value={p.id}>
								{p.name}
							</option>
						))}
					</select>
					{hasChildren && (
						<p className="mt-1 text-xs text-zinc-500">
							This category has subcategories, so it cannot be moved.
						</p>
					)}
				</div>

				<div>
					<label
						htmlFor="category-order"
						className="mb-1 block text-sm font-medium"
					>
						Sort order
					</label>
					<input
						id="category-order"
						type="number"
						min={0}
						max={9999}
						value={sortOrder}
						onChange={(e) => setSortOrder(e.target.value)}
						disabled={submitting}
						className={inputClass}
					/>
				</div>

				<label className="flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						checked={isActive}
						onChange={(e) => setIsActive(e.target.checked)}
						disabled={submitting}
					/>
					Active
				</label>

				<div>
					<label
						htmlFor="category-image"
						className="mb-1 block text-sm font-medium"
					>
						Image (JPG, PNG or WebP; big photos are resized automatically)
					</label>
					{shownImage && (
						<div className="mb-2 flex items-center gap-3">
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={shownImage}
								alt="Category preview"
								className="h-16 w-16 rounded-lg object-cover"
							/>
							<button
								type="button"
								onClick={handleRemoveImage}
								disabled={submitting}
								className="text-xs text-red-600 hover:underline"
							>
								Remove image
							</button>
						</div>
					)}
					<input
						key={inputKey}
						id="category-image"
						type="file"
						accept={IMAGE_ACCEPT}
						onChange={handleFile}
						disabled={submitting}
						className="block w-full text-sm"
					/>
				</div>

				{error && (
					<p
						role="alert"
						className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
					>
						{error}
					</p>
				)}

				<div className="flex justify-end gap-2">
					<button
						type="button"
						onClick={onClose}
						disabled={submitting}
						className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={submitting}
						className="rounded-lg bg-brand-600 shadow-sm hover:bg-brand-700 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
					>
						{submitting
							? "Saving..."
							: isEdit
								? "Save changes"
								: "Add category"}
					</button>
				</div>
			</form>
		</Modal>
	);
}
