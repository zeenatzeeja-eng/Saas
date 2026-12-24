"use client";

import { Modal } from "@/components/ui";
import { MediaGrid } from "./MediaGrid";

export function MediaPicker({ onPick, onClose }) {
	return (
		<Modal title="Choose an image" description="Upload a new image or pick one from your library." size="lg" onClose={onClose}>
			<MediaGrid onPick={(m) => onPick(m)} />
		</Modal>
	);
}
