"use client";

import { useEffect, useState } from "react";
import {
	Alert,
	Badge,
	Button,
	Card,
	EmptyState,
	Field,
	Input,
	LoadingBlock,
	PageHeader,
	Switch,
	Textarea,
} from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useStore } from "@/features/store/useStore";
import { RichTextEditor } from "@/features/products/RichTextEditor";
import { MediaPicker } from "@/features/media/MediaPicker";
import { toSlug } from "@/features/storefront/appearanceUtils";
import { createPost, deletePost, getPost, listPosts, updatePost } from "./blogApi";

const date = (iso) => new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

function PostEditor({ postId, storeSlug, onDone }) {
	const [form, setForm] = useState(postId ? null : { title: "", slug: "", excerpt: "", content: "", coverImage: "", published: false });
	const [slugEdited, setSlugEdited] = useState(Boolean(postId));
	const [picking, setPicking] = useState(false);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		if (!postId) return;
		getPost(postId)
			.then((d) => setForm({ ...d.post, coverImage: d.post.coverImage ?? "" }))
			.catch((err) => setError(err.message));
	}, [postId]);

	const set = (patch) => setForm((f) => ({ ...f, ...patch }));

	async function save(published) {
		setBusy(true);
		setError("");
		const body = { title: form.title, slug: form.slug, excerpt: form.excerpt, content: form.content, coverImage: form.coverImage || null, published };
		try {
			if (postId) await updatePost(postId, body);
			else await createPost(body);
			onDone(published ? "Post published" : "Draft saved");
		} catch (err) {
			setError(err.message);
			setBusy(false);
		}
	}

	if (!form) {
		return (
			<div>
				<Alert tone="error">{error}</Alert>
				{!error && <LoadingBlock />}
			</div>
		);
	}

	return (
		<div className="space-y-5">
			<PageHeader
				title={postId ? "Edit post" : "New post"}
				actions={
					<>
						<Button variant="secondary" onClick={() => onDone("")} disabled={busy}>Cancel</Button>
						<Button variant="secondary" onClick={() => save(false)} loading={busy}>Save draft</Button>
						<Button onClick={() => save(true)} loading={busy}>{form.published ? "Update" : "Publish"}</Button>
					</>
				}
			/>
			<Alert tone="error">{error}</Alert>
			<div className="grid gap-5 lg:grid-cols-[1fr_300px]">
				<Card className="space-y-5 p-6">
					<Field label="Title" htmlFor="post-title">
						<Input
							id="post-title"
							value={form.title}
							maxLength={120}
							onChange={(e) => set(slugEdited ? { title: e.target.value } : { title: e.target.value, slug: toSlug(e.target.value) })}
							placeholder="e.g. 5 steps to glowing skin this winter"
						/>
					</Field>
					<Field label="Content">
						<RichTextEditor value={form.content} onChange={(content) => set({ content })} minHeight={320} />
					</Field>
				</Card>
				<div className="space-y-5">
					<Card className="space-y-4 p-5">
						<Switch label="Published" description="Drafts are only visible to you." checked={form.published} onChange={(published) => set({ published })} />
						<Field label="Post URL" htmlFor="post-slug" hint={`/${storeSlug}/blog/${form.slug || "..."}`}>
							<Input id="post-slug" value={form.slug} maxLength={80} onChange={(e) => { setSlugEdited(true); set({ slug: toSlug(e.target.value) }); }} />
						</Field>
						<Field label="Summary" htmlFor="post-excerpt" optional hint="Shown on the blog list.">
							<Textarea id="post-excerpt" rows={3} maxLength={300} value={form.excerpt} onChange={(e) => set({ excerpt: e.target.value })} />
						</Field>
					</Card>
					<Card className="space-y-3 p-5">
						<p className="text-sm font-medium text-zinc-800">Cover image</p>
						{form.coverImage ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img src={form.coverImage} alt="" className="aspect-[16/9] w-full rounded-lg object-cover ring-1 ring-zinc-200" />
						) : (
							<div className="flex aspect-[16/9] items-center justify-center rounded-lg bg-zinc-100 text-zinc-400">
								<Icon name="image" className="h-8 w-8" />
							</div>
						)}
						<div className="flex gap-2">
							<Button size="sm" variant="secondary" onClick={() => setPicking(true)}>{form.coverImage ? "Change" : "Choose image"}</Button>
							{form.coverImage && <Button size="sm" variant="ghost" onClick={() => set({ coverImage: "" })}>Remove</Button>}
						</div>
					</Card>
				</div>
			</div>
			{picking && (
				<MediaPicker
					onClose={() => setPicking(false)}
					onPick={(m) => {
						set({ coverImage: m.url });
						setPicking(false);
					}}
				/>
			)}
		</div>
	);
}

export function BlogPage() {
	const { store } = useStore();
	const [posts, setPosts] = useState(null);
	const [editing, setEditing] = useState(null); // null | "new" | id
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");
	const [reload, setReload] = useState(0);

	useEffect(() => {
		listPosts()
			.then((d) => setPosts(d.posts))
			.catch((err) => setError(err.message));
	}, [reload]);

	async function remove(p) {
		if (!window.confirm(`Delete "${p.title}"?`)) return;
		try {
			await deletePost(p.id);
			setNotice("Post deleted");
			setReload((n) => n + 1);
		} catch (err) {
			setError(err.message);
		}
	}

	if (editing) {
		return (
			<PostEditor
				postId={editing === "new" ? null : editing}
				storeSlug={store?.slug}
				onDone={(message) => {
					setEditing(null);
					setNotice(message);
					setReload((n) => n + 1);
				}}
			/>
		);
	}

	return (
		<div className="space-y-5">
			<PageHeader
				title="Blog"
				description={`Share tips, routines and news. Your blog lives at /${store?.slug ?? "store"}/blog — add it to your menu with a custom link.`}
				actions={
					<Button onClick={() => setEditing("new")}>
						<Icon name="plus" className="h-4 w-4" />
						New post
					</Button>
				}
			/>
			<Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert>
			<Alert tone="error">{error}</Alert>
			{!posts && !error && <LoadingBlock />}
			{posts && (
				<Card className="overflow-hidden">
					{posts.length === 0 ? (
						<EmptyState
							icon={<Icon name="page" />}
							title="No posts yet"
							description="A skincare routine or a product guide helps customers trust your brand."
							action={<Button onClick={() => setEditing("new")}>Write your first post</Button>}
						/>
					) : (
						<ul className="divide-y divide-zinc-100">
							{posts.map((p) => (
								<li key={p.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
									<div className="h-12 w-20 shrink-0 overflow-hidden rounded-md bg-zinc-100">
										{p.coverImage && (
											// eslint-disable-next-line @next/next/no-img-element
											<img src={p.coverImage} alt="" className="h-full w-full object-cover" />
										)}
									</div>
									<div className="min-w-0 flex-1">
										<p className="truncate font-medium text-zinc-900">{p.title}</p>
										<p className="text-xs text-zinc-500">
											{p.published ? `Published ${date(p.publishedAt)}` : `Draft · edited ${date(p.updatedAt)}`}
										</p>
									</div>
									<Badge tone={p.published ? "success" : "neutral"}>{p.published ? "Published" : "Draft"}</Badge>
									{p.published && store && (
										<Button size="sm" variant="ghost" href={`/${store.slug}/blog/${p.slug}`} target="_blank" rel="noreferrer">View</Button>
									)}
									<Button size="sm" variant="secondary" onClick={() => setEditing(p.id)}>
										<Icon name="pencil" className="h-3.5 w-3.5" />
										Edit
									</Button>
									<Button size="sm" variant="danger-outline" onClick={() => remove(p)} aria-label={`Delete ${p.title}`}>
										<Icon name="trash" className="h-3.5 w-3.5" />
									</Button>
								</li>
							))}
						</ul>
					)}
				</Card>
			)}
		</div>
	);
}
