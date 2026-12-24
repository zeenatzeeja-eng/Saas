"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Badge, Button, Card, CardHeader, PageHeader } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { apiFetch } from "@/lib/api";
import { parseCsv, toCsv } from "./csv";

const COLUMNS = ["name", "category", "price", "comparePrice", "sku", "stock", "description", "active"];
const MAX_ROWS = 200;

const TEMPLATE = toCsv([
	COLUMNS,
	["Vitamin C Glow Serum", "Skincare", "2499", "3299", "VC-SERUM-30", "25", "Brightening serum for daily use", "true"],
	["Velvet Matte Lipstick", "Makeup", "1299", "", "", "40", "", "true"],
]);

function downloadTemplate() {
	const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" }));
	const a = document.createElement("a");
	a.href = url;
	a.download = "products-template.csv";
	a.click();
	URL.revokeObjectURL(url);
}

export function BulkUploadPage() {
	const [fileName, setFileName] = useState("");
	const [rows, setRows] = useState(null);
	const [error, setError] = useState("");
	const [result, setResult] = useState(null);
	const [busy, setBusy] = useState(false);

	async function onFile(e) {
		const file = e.target.files?.[0];
		e.target.value = "";
		setResult(null);
		setError("");
		setRows(null);
		if (!file) return;
		if (file.size > 2 * 1024 * 1024) return setError("The file is too big (max 2 MB)");
		const table = parseCsv(await file.text());
		if (table.length < 2) return setError("The file needs a header row and at least one product");
		const header = table[0].map((h) => h.trim());
		const missing = ["name", "category", "price"].filter((c) => !header.includes(c));
		if (missing.length) return setError(`Missing column(s): ${missing.join(", ")}. Download the template to see the format.`);
		const data = table.slice(1).map((cells) => Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? "").trim()])));
		if (data.length > MAX_ROWS) return setError(`Import at most ${MAX_ROWS} products at a time (this file has ${data.length})`);
		setFileName(file.name);
		setRows(data);
	}

	async function runImport() {
		setBusy(true);
		setError("");
		try {
			const d = await apiFetch("/api/content/products/import", { method: "POST", body: { rows } });
			setResult(d);
			setRows(null);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="space-y-5">
			<PageHeader
				title="Bulk upload"
				description="Add many products at once from a spreadsheet (Excel or Google Sheets saved as CSV). Add photos afterwards from each product."
				actions={
					<Button variant="secondary" onClick={downloadTemplate}>
						Download template
					</Button>
				}
			/>
			<Alert tone="error">{error}</Alert>

			<Card>
				<CardHeader title="1. Prepare your file" />
				<div className="space-y-2 p-5 text-sm text-zinc-600">
					<p>Columns: <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">{COLUMNS.join(", ")}</code></p>
					<ul className="list-disc space-y-1 pl-5">
						<li><strong>name</strong>, <strong>category</strong> and <strong>price</strong> are required. New categories are created for you.</li>
						<li>Prices in Rupees, like <code>1499</code>. Leave <strong>comparePrice</strong> empty if the product is not on sale.</li>
						<li><strong>active</strong>: <code>true</code> to show on the store, <code>false</code> to keep it hidden.</li>
						<li>Up to {MAX_ROWS} products per file, within your plan&apos;s product limit.</li>
					</ul>
				</div>
			</Card>

			<Card>
				<CardHeader title="2. Upload" />
				<div className="space-y-4 p-5">
					<label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 px-6 py-10 text-sm text-zinc-500 hover:border-brand-400 hover:bg-brand-50/40">
						<Icon name="page" className="h-8 w-8 text-zinc-400" />
						<span className="font-medium text-zinc-700">{fileName ? `Chosen: ${fileName}` : "Choose a CSV file"}</span>
						<input type="file" accept=".csv,text/csv" onChange={onFile} className="sr-only" />
					</label>

					{rows && (
						<>
							<div className="max-h-80 overflow-auto rounded-lg border border-zinc-200">
								<table className="w-full text-left text-xs">
									<thead className="sticky top-0 bg-zinc-50 uppercase tracking-wide text-zinc-500">
										<tr>
											<th className="px-3 py-2">Line</th>
											{["name", "category", "price", "stock", "sku"].map((c) => <th key={c} className="px-3 py-2">{c}</th>)}
										</tr>
									</thead>
									<tbody className="divide-y divide-zinc-100">
										{rows.slice(0, 50).map((r, i) => (
											<tr key={i}>
												<td className="px-3 py-1.5 text-zinc-400">{i + 2}</td>
												<td className="px-3 py-1.5">{r.name}</td>
												<td className="px-3 py-1.5">{r.category}</td>
												<td className="px-3 py-1.5">{r.price}</td>
												<td className="px-3 py-1.5">{r.stock}</td>
												<td className="px-3 py-1.5 font-mono">{r.sku}</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
							<div className="flex items-center justify-between gap-3">
								<p className="text-sm text-zinc-600">{rows.length} products ready{rows.length > 50 ? " (first 50 shown)" : ""}</p>
								<Button onClick={runImport} loading={busy}>
									Import {rows.length} products
								</Button>
							</div>
						</>
					)}
				</div>
			</Card>

			{result && (
				<Card>
					<CardHeader
						title="Import finished"
						actions={
							<div className="flex gap-2">
								<Badge tone="success">{result.created.length} added</Badge>
								{result.errors.length > 0 && <Badge tone="danger">{result.errors.length} skipped</Badge>}
							</div>
						}
					/>
					{result.errors.length > 0 ? (
						<div className="p-5">
							<p className="mb-3 text-sm text-zinc-600">Fix these lines in your file and import them again:</p>
							<ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-sm">
								{result.errors.map((e) => (
									<li key={e.line} className="flex gap-3 px-4 py-2">
										<span className="w-16 shrink-0 text-zinc-400">Line {e.line}</span>
										<span className="w-48 shrink-0 truncate font-medium">{e.name || "—"}</span>
										<span className="text-red-600">{e.message}</span>
									</li>
								))}
							</ul>
						</div>
					) : (
						<p className="p-5 text-sm text-zinc-600">
							All products were added.{" "}
							<Link href="/dashboard/products" className="font-medium text-brand-700 hover:underline">View products →</Link>
						</p>
					)}
				</Card>
			)}
		</div>
	);
}
