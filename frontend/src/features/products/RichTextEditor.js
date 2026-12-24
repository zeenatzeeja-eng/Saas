"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { MediaPicker } from "@/features/media/MediaPicker";
import { cx } from "@/components/ui";

function ToolButton({ onClick, active, label, children, disabled }) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			aria-label={label}
			aria-pressed={active}
			title={label}
			className={cx(
				"flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm transition-colors disabled:opacity-40",
				active ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
			)}
		>
			{children}
		</button>
	);
}

const Divider = () => <span className="mx-1 h-5 w-px bg-zinc-200" aria-hidden="true" />;

// value is an HTML string; onChange receives HTML. The backend sanitizes it.
export function RichTextEditor({ value, onChange, disabled, minHeight = 160 }) {
	const [picking, setPicking] = useState(false);
	const editor = useEditor({
		extensions: [
			StarterKit.configure({
				// h1 kept so older content keeps its headings.
				heading: { levels: [1, 2, 3] },
				link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
			}),
			Image.configure({ HTMLAttributes: { class: "rounded-lg max-w-full h-auto" } }),
		],
		content: value,
		editable: !disabled,
		immediatelyRender: false,
		editorProps: {
			attributes: {
				class:
					"outline-none text-sm leading-6 text-zinc-800 " +
					"[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-semibold " +
					"[&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold " +
					"[&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:font-semibold " +
					"[&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 " +
					"[&_blockquote]:border-l-2 [&_blockquote]:border-zinc-300 [&_blockquote]:pl-3 [&_blockquote]:text-zinc-600 " +
					"[&_a]:text-brand-700 [&_a]:underline [&_img]:my-3 [&_img]:max-h-80 [&_img]:rounded-lg",
			},
		},
		onUpdate: ({ editor }) => onChange(editor.getHTML()),
	});

	useEffect(() => {
		if (editor) editor.setEditable(!disabled);
	}, [editor, disabled]);

	if (!editor) {
		return <div className="h-48 animate-pulse rounded-lg border border-zinc-200 bg-zinc-50" />;
	}

	const chain = () => editor.chain().focus();

	function setLink() {
		const previous = editor.getAttributes("link").href ?? "";
		const url = window.prompt("Link address (https://... or /page)", previous);
		if (url === null) return;
		if (url.trim() === "") {
			chain().extendMarkRange("link").unsetLink().run();
			return;
		}
		chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
	}

	return (
		<div className="overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
			<div className="flex flex-wrap items-center gap-0.5 border-b border-zinc-200 bg-zinc-50 px-2 py-1.5">
				<ToolButton label="Heading" active={editor.isActive("heading", { level: 2 })} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
					H2
				</ToolButton>
				<ToolButton label="Subheading" active={editor.isActive("heading", { level: 3 })} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
					H3
				</ToolButton>
				<Divider />
				<ToolButton label="Bold" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()}>
					<b>B</b>
				</ToolButton>
				<ToolButton label="Italic" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()}>
					<i>I</i>
				</ToolButton>
				<ToolButton label="Link" active={editor.isActive("link")} onClick={setLink}>
					🔗
				</ToolButton>
				<Divider />
				<ToolButton label="Bullet list" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()}>
					• List
				</ToolButton>
				<ToolButton label="Numbered list" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()}>
					1. List
				</ToolButton>
				<ToolButton label="Quote" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()}>
					❝
				</ToolButton>
				<ToolButton label="Image" onClick={() => setPicking(true)} disabled={disabled}>
					🖼 Image
				</ToolButton>
				<Divider />
				<ToolButton label="Undo" disabled={!editor.can().undo()} onClick={() => chain().undo().run()}>
					↶
				</ToolButton>
				<ToolButton label="Redo" disabled={!editor.can().redo()} onClick={() => chain().redo().run()}>
					↷
				</ToolButton>
			</div>
			<EditorContent editor={editor} className="px-4 py-3" style={{ minHeight }} />
			{picking && (
				<MediaPicker
					onClose={() => setPicking(false)}
					onPick={(m) => {
						chain().setImage({ src: m.url, alt: m.name || "" }).run();
						setPicking(false);
					}}
				/>
			)}
		</div>
	);
}
