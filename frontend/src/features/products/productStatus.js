// Paisa (integer) ko Rs mein dikhata hai: 150000 -> "Rs 1,500"
export function formatRs(paisa) {
	return `Rs ${(paisa / 100).toLocaleString("en-PK", {
		maximumFractionDigits: 2,
	})}`;
}
