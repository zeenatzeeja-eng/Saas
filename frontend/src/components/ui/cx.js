// Joins class names, skipping empty values: cx("a", cond && "b") -> "a b".
export function cx(...parts) {
	return parts.filter(Boolean).join(" ");
}
