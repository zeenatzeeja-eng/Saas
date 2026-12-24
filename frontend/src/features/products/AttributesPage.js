"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Card, EmptyState, LoadingBlock, PageHeader } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { getAttributes, saveAttributes } from "./productsApi";
import { ValueChips } from "./VariantsEditor";

// Reusable option sets (e.g. Shade: Ruby, Nude). Picked in the product form's Variants section.
export function AttributesPage() {
	const [list, setList] = useState(null);
	const [saving, setSaving] = useState(false);
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");

	useEffect(() => {
		getAttributes()
			.then((d) => setList(d.attributes))
			.catch((err) => setError(err.message));
	}, []);

	const update = (i, patch) => setList((prev) => prev.map((a, j) => (j === i ? { ...a, ...patch } : a)));

	async function save() {
		const clean = list.filter((a) => a.name.trim() && a.values.length).map((a) => ({ name: a.name.trim(), values: a.values }));
		setSaving(true);
		setError("");
		setNotice("");
		try {
			const d = await saveAttributes(clean);
			setList(d.attributes);
			setNotice("Attributes saved");
		} catch (err) {
			setError(err.message);
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="space-y-5">
			<PageHeader
				title="Attributes"
				description="Save option lists you use often, like Shade or Size. Add them to any product in one click under Variants."
				actions={
					list && (
						<Button onClick={save} loading={saving}>
							Save attributes
						</Button>
					)
				}
			/>
			<Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert>
			<Alert tone="error">{error}</Alert>
			{!list && !error && <LoadingBlock />}
			{list && (
				<Card>
					{list.length === 0 ? (
						<EmptyState
							icon={<Icon name="layout" />}
							title="No attributes yet"
							description="Beauty stores usually save Shade, Size (ml) and Skin type."
							action={<Button onClick={() => setList([{ name: "Shade", values: [] }])}>Add your first attribute</Button>}
						/>
					) : (
						<div className="space-y-3 p-5">
							{list.map((a, i) => (
								<div key={i} className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3 sm:grid-cols-[180px_1fr_auto]">
									<input
										value={a.name}
										onChange={(e) => update(i, { name: e.target.value.slice(0, 30) })}
										placeholder="Name, e.g. Shade"
										aria-label={`Attribute ${i + 1} name`}
										className="h-9 rounded-lg border border-zinc-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
									/>
									<ValueChips idPrefix={`attr-${i}`} values={a.values} onChange={(values) => update(i, { values })} />
									<Button size="icon" variant="ghost" aria-label="Remove attribute" onClick={() => setList((prev) => prev.filter((_, j) => j !== i))}>
										<Icon name="trash" className="h-4 w-4" />
									</Button>
								</div>
							))}
							{list.length < 20 && (
								<Button size="sm" variant="secondary" onClick={() => setList((prev) => [...prev, { name: "", values: [] }])}>
									<Icon name="plus" className="h-4 w-4" />
									Add attribute
								</Button>
							)}
						</div>
					)}
				</Card>
			)}
		</div>
	);
}
