// Paisa (integer) -> "Rs 1,500". Safe to use in server and client components.
export function formatPrice(paisa) {
	return `Rs ${(paisa / 100).toLocaleString("en-PK")}`;
}
