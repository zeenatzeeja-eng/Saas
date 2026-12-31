"use client";

import { PageHeader } from "@/components/ui";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { listCategories } from "@/features/categories/categoriesApi";
import { flattenCategories } from "@/features/categories/flattenCategories";
import { createProduct, getAttributes, getProduct, updateProduct } from "./productsApi";
import { VariantsEditor, rowsToVariants, variantsToRows } from "./VariantsEditor";
import { RichTextEditor } from "./RichTextEditor";
import { AiDescriptionWriter } from "./AiDescriptionWriter";
import { IMAGE_ACCEPT, prepareImage } from "@/lib/prepareImage";
import { PlanErrorMessage } from "@/features/billing/Locked";

const MAX_IMAGES = 3;
const SKU_PATTERN = /^[A-Za-z0-9-]{3,40}$/;

const inputClass =
	"w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60";

const labelClass = "mb-1 block text-sm font-medium";


// productId ho to edit mode, warna naya product.
export function ProductFormPage({ productId }) {
	const router = useRouter();
	const isEdit = Boolean(productId);

	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [categories, setCategories] = useState([]);

	const [name, setName] = useState("");
	const [sku, setSku] = useState("");
	const [categoryId, setCategoryId] = useState("");
	const [price, setPrice] = useState("");
	const [comparePrice, setComparePrice] = useState("");
	const [stock, setStock] = useState("0");
	const [description, setDescription] = useState("");
	// Bumped when AI writes the text, so the editor reloads with it.
	const [editorKey, setEditorKey] = useState(0);
	const [isActive, setIsActive] = useState(true);

	const [hasVariants, setHasVariants] = useState(false);
	const [hadVariants, setHadVariants] = useState(false);
	const [options, setOptions] = useState([]);
	const [variantRows, setVariantRows] = useState([]);
	const [attributes, setAttributes] = useState([]);

	const [existing, setExisting] = useState([]); // server par saved images
	const [removeUrls, setRemoveUrls] = useState([]); // jo existing images hatani hain
	const [newImages, setNewImages] = useState([]); // { file, url }
	const [inputKey, setInputKey] = useState(0);

	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [preparing, setPreparing] = useState(false);

	// Component band hone par sare preview URLs free karo.
	// Jab newImages badlen to purane preview URLs free karo (cleanup pichle set par chalta hai).
	useEffect(() => {
		const urls = newImages.map((img) => img.url);
		return () => urls.forEach((url) => URL.revokeObjectURL(url));
	}, [newImages]);

	// Categories aur (edit mode mein) product ka data load karo.
	useEffect(() => {
		let cancelled = false;
		async function load() {
			try {
				const [cats, prod] = await Promise.all([
					listCategories(),
					isEdit ? getProduct(productId) : Promise.resolve(null),
				]);
				if (cancelled) return;
				setCategories(flattenCategories(cats.categories));
				if (prod) {
					const p = prod.product;
					setName(p.name);
					setSku(p.sku ?? "");
					setCategoryId(p.categoryId);
					setPrice(String(p.price / 100));
					setComparePrice(p.comparePrice ? String(p.comparePrice / 100) : "");
					setStock(String(p.stock));
					setDescription(p.description ?? "");
					setIsActive(p.isActive);
					setExisting(p.images);
					if (p.variants?.length) {
						setHasVariants(true);
						setHadVariants(true);
						setOptions(p.options);
						setVariantRows(variantsToRows(p.variants));
					}
				}
			} catch (err) {
				if (!cancelled) setLoadError(err.message);
			} finally {
				if (!cancelled) setLoading(false);
			}
		}
		load();
		return () => {
			cancelled = true;
		};
	}, [isEdit, productId]);

	const keptExistingCount = existing.filter(
		(img) => !removeUrls.includes(img.url),
	).length;
	const totalImages = keptExistingCount + newImages.length;

	async function handlePickImages(e) {
		const picked = Array.from(e.target.files ?? []);
		setInputKey((k) => k + 1); // file input reset, taake same file dobara chun sakein
		if (picked.length === 0) return;

		if (totalImages + picked.length > MAX_IMAGES) {
			setError(`A product can have at most ${MAX_IMAGES} images`);
			return;
		}
		setError("");
		setPreparing(true);
		try {
			// Bari photos yahin chhoti ho jati hain (2 MB se kam), seller ko kuch nahi karna.
			const ready = [];
			for (const file of picked) ready.push(await prepareImage(file, { maxSide: 2000, maxBytes: 1.3 * 1024 * 1024 }));
			setNewImages((prev) => [
				...prev,
				...ready.map((file) => ({ file, url: URL.createObjectURL(file) })),
			]);
		} catch (err) {
			setError(err.message);
		} finally {
			setPreparing(false);
		}
	}

	function removeNewImage(index) {
		const target = newImages[index];
		URL.revokeObjectURL(target.url);
		setNewImages((prev) => prev.filter((_, i) => i !== index));
	}

	function toggleExistingRemoval(url) {
		setRemoveUrls((prev) =>
			prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url],
		);
	}

	// Saved attributes for the variants editor (optional, ignore failures).
	useEffect(() => {
		getAttributes()
			.then((d) => setAttributes(d.attributes))
			.catch(() => {});
	}, []);

	async function handleSubmit(e) {
		e.preventDefault();
		if (submitting) return;
		setError("");

		const trimmed = name.trim();
		if (trimmed.length < 2)
			return setError("Name must be at least 2 characters");
		if (!categoryId) return setError("Please choose a category");

		const trimmedSku = sku.trim();
		if (trimmedSku !== "" && !SKU_PATTERN.test(trimmedSku)) {
			return setError("SKU must be 3 to 40 letters, digits or dashes");
		}

		// Variants: price and stock come from each variant.
		let variantPayload = null;
		if (hasVariants) {
			const usable = options.filter((o) => o.name.trim() && o.values.length);
			if (usable.length === 0 || variantRows.length === 0) {
				return setError("Add at least one option with values, or switch off options");
			}
			const v = rowsToVariants(variantRows);
			if (v.error) return setError(v.error);
			variantPayload = { options: usable.map((o) => ({ name: o.name.trim(), values: o.values })), variants: v.variants };
		}

		// Rs se paisa: "1500" -> 150000
		const rupees = Number(price);
		if (!hasVariants && (price === "" || !Number.isFinite(rupees) || rupees < 0)) {
			return setError("Price must be 0 or more");
		}

		const compareRs = comparePrice === "" ? null : Number(comparePrice);
		if (!hasVariants && compareRs !== null && (!Number.isFinite(compareRs) || compareRs < 0)) {
			return setError("Compare price must be 0 or more");
		}

		const stockNum = Number(stock);
		if (!hasVariants && (!Number.isInteger(stockNum) || stockNum < 0)) {
			return setError("Stock must be a whole number, 0 or more");
		}

		const body = new FormData();
		body.append("name", trimmed);
		body.append("sku", trimmedSku);
		body.append("categoryId", categoryId);
		body.append("description", description.trim());
		if (variantPayload) {
			body.append("options", JSON.stringify(variantPayload.options));
			body.append("variants", JSON.stringify(variantPayload.variants));
		} else {
			if (hadVariants) {
				// Options switched off: remove the old variants.
				body.append("options", "[]");
				body.append("variants", "[]");
			}
			body.append("price", String(Math.round(rupees * 100)));
			// Khali compare price bhejne par backend null karega.
			body.append(
				"comparePrice",
				compareRs === null ? "" : String(Math.round(compareRs * 100)),
			);
			body.append("stock", String(stockNum));
		}
		body.append("isActive", String(isActive));
		if (isEdit && removeUrls.length > 0) {
			body.append("removeImages", JSON.stringify(removeUrls));
		}
		for (const img of newImages) body.append("images", img.file);

		setSubmitting(true);
		try {
			if (isEdit) await updateProduct(productId, body);
			else await createProduct(body);
			router.push("/dashboard/products");
			router.refresh();
		} catch (err) {
			// Keep the whole error: a plan limit shows an Upgrade button.
			setError(err.status ? err : "Could not reach the server. Please try again.");
			setSubmitting(false);
		}
	}

	if (loading) {
		return <p className="text-sm text-zinc-500">Loading...</p>;
	}

	if (loadError) {
		return (
			<div className="space-y-4">
				<p
					role="alert"
					className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
				>
					{loadError}
				</p>
				<Link href="/dashboard/products" className="text-sm hover:underline">
					Back to products
				</Link>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-3xl space-y-6">
			<PageHeader
				title={isEdit ? "Edit product" : "Add product"}
				back={{ href: "/dashboard/products", label: "Products" }}
			/>

			<form
				onSubmit={handleSubmit}
				className="space-y-6 rounded-xl border border-zinc-200 bg-white shadow-sm p-5"
			>
				<section className="grid gap-4 md:grid-cols-2">
					<div className="md:col-span-2">
						<label htmlFor="product-name" className={labelClass}>
							Name
						</label>
						<input
							id="product-name"
							type="text"
							maxLength={120}
							value={name}
							onChange={(e) => setName(e.target.value)}
							disabled={submitting}
							placeholder="Red Lipstick"
							className={inputClass}
						/>
					</div>

					<div>
						<label htmlFor="product-sku" className={labelClass}>
							SKU (optional)
						</label>
						<input
							id="product-sku"
							type="text"
							maxLength={40}
							value={sku}
							onChange={(e) => setSku(e.target.value)}
							disabled={submitting}
							placeholder="EDU-101"
							className={inputClass}
						/>
					</div>

					<div>
						<label htmlFor="product-category" className={labelClass}>
							Category
						</label>
						<select
							id="product-category"
							value={categoryId}
							onChange={(e) => setCategoryId(e.target.value)}
							disabled={submitting}
							className={inputClass}
						>
							<option value="">Choose a category</option>
							{categories.map((c) => (
								<option key={c.id} value={c.id}>
									{c.name}
								</option>
							))}
						</select>
					</div>

					{hasVariants ? (
						<p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800 md:col-span-2">
							Price and stock are set per variant below.
						</p>
					) : (
						<>
					<div>
						<label htmlFor="product-price" className={labelClass}>
							Price (Rs)
						</label>
						<input
							id="product-price"
							type="number"
							min={0}
							step="0.01"
							value={price}
							onChange={(e) => setPrice(e.target.value)}
							disabled={submitting}
							placeholder="1500"
							className={inputClass}
						/>
					</div>

					<div>
						<label htmlFor="product-compare" className={labelClass}>
							Compare price (Rs, optional)
						</label>
						<input
							id="product-compare"
							type="number"
							min={0}
							step="0.01"
							value={comparePrice}
							onChange={(e) => setComparePrice(e.target.value)}
							disabled={submitting}
							placeholder="2500"
							className={inputClass}
						/>
					</div>

					<div>
						<label htmlFor="product-stock" className={labelClass}>
							Stock
						</label>
						<input
							id="product-stock"
							type="number"
							min={0}
							step="1"
							value={stock}
							onChange={(e) => setStock(e.target.value)}
							disabled={submitting}
							className={inputClass}
						/>
					</div>

						</>
					)}

					<label className="flex items-end gap-2 pb-2 text-sm">
						<input
							type="checkbox"
							checked={isActive}
							onChange={(e) => setIsActive(e.target.checked)}
							disabled={submitting}
						/>
						Active (store par dikhayein)
					</label>

					<div className="md:col-span-2">
						<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
							<span className={labelClass}>Description</span>
							<AiDescriptionWriter
								productName={name}
								categoryName={categories.find((c) => c.id === categoryId)?.name}
								hasDescription={description.replace(/<[^>]*>/g, "").trim().length > 0}
								disabled={submitting}
								onWritten={(html) => {
									setDescription(html);
									setEditorKey((k) => k + 1);
								}}
							/>
						</div>
						<RichTextEditor
							key={editorKey}
							value={description}
							onChange={setDescription}
							disabled={submitting}
						/>
					</div>
				</section>

				<VariantsEditor
					enabled={hasVariants}
					onToggle={setHasVariants}
					options={options}
					setOptions={setOptions}
					rows={variantRows}
					setRows={setVariantRows}
					attributes={attributes}
					defaults={{ price, stock: stock || "0" }}
				/>

				<section className="space-y-3">
					<p className="text-sm font-medium">
						Images ({totalImages} / {MAX_IMAGES})
					</p>

					{existing.length > 0 && (
						<ul className="flex flex-wrap gap-3">
							{existing.map((img) => {
								const removed = removeUrls.includes(img.url);
								return (
									<li
										key={img.url}
										className="flex flex-col items-center gap-1"
									>
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img
											src={img.url}
											alt=""
											className={`h-20 w-20 rounded-lg object-cover ${removed ? "opacity-40" : ""}`}
										/>
										<button
											type="button"
											onClick={() => toggleExistingRemoval(img.url)}
											disabled={submitting}
											className="text-xs text-red-600 hover:underline"
										>
											{removed ? "Undo" : "Remove"}
										</button>
									</li>
								);
							})}
						</ul>
					)}

					{newImages.length > 0 && (
						<ul className="flex flex-wrap gap-3">
							{newImages.map((img, i) => (
								<li key={img.url} className="relative">
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img
										src={img.url}
										alt=""
										className="h-20 w-20 rounded-lg object-cover"
									/>
									<button
										type="button"
										onClick={() => removeNewImage(i)}
										aria-label="Remove image"
										className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white"
									>
										x
									</button>
								</li>
							))}
						</ul>
					)}

					<input
						key={inputKey}
						id="product-images"
						type="file"
						multiple
						accept={IMAGE_ACCEPT}
						onChange={handlePickImages}
						disabled={submitting || preparing || totalImages >= MAX_IMAGES}
						className="block w-full text-sm"
					/>
					<p className="text-xs text-zinc-500">
						{preparing ? "Optimizing images…" : "JPG, PNG or WebP. Big photos are resized automatically."}
					</p>
				</section>

				<PlanErrorMessage error={error} />

				<div className="flex justify-end gap-2 border-t border-zinc-200 pt-4">
					<Link
						href="/dashboard/products"
						className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100"
					>
						Cancel
					</Link>
					<button
						type="submit"
						disabled={submitting}
						className="rounded-lg bg-brand-600 shadow-sm hover:bg-brand-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
					>
						{submitting ? "Saving..." : isEdit ? "Save changes" : "Add product"}
					</button>
				</div>
			</form>
		</div>
	);
}
