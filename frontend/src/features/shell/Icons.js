// Line icons (24px grid, 2px stroke). Add new ones here by name.
const PATHS = {
	dashboard: (
		<>
			<path d="M3 10.5 12 3l9 7.5" />
			<path d="M5 9.5V21h14V9.5" />
			<path d="M10 21v-6h4v6" />
		</>
	),
	orders: (
		<>
			<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
			<path d="M3 6h18" />
			<path d="M16 10a4 4 0 0 1-8 0" />
		</>
	),
	products: (
		<>
			<path d="M21 8 12 3 3 8v8l9 5 9-5z" />
			<path d="m3 8 9 5 9-5" />
			<path d="M12 13v8" />
		</>
	),
	categories: (
		<>
			<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z" />
			<circle cx="7" cy="7" r="1" />
		</>
	),
	customers: (
		<>
			<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
			<circle cx="9" cy="7" r="4" />
			<path d="M23 21v-2a4 4 0 0 0-3-3.9" />
			<path d="M16 3.1a4 4 0 0 1 0 7.8" />
		</>
	),
	coupons: (
		<>
			<path d="M3 9a3 3 0 0 0 0 6v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4a3 3 0 0 0 0-6V5a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" />
			<path d="M9 9h.01M15 15h.01M15 9l-6 6" />
		</>
	),
	settings: (
		<>
			<circle cx="12" cy="12" r="3" />
			<path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
		</>
	),
	store: (
		<>
			<path d="M3 9 4.5 4h15L21 9" />
			<path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
			<path d="M5 12v9h14v-9" />
			<path d="M10 21v-5h4v5" />
		</>
	),
	palette: (
		<>
			<path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A1.6 1.6 0 0 1 12 22z" />
			<circle cx="7.5" cy="10.5" r="1" />
			<circle cx="12" cy="7.5" r="1" />
			<circle cx="16.5" cy="10.5" r="1" />
		</>
	),
	page: (
		<>
			<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
			<path d="M14 2v6h6M8 13h8M8 17h5" />
		</>
	),
	link: (
		<>
			<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
			<path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
		</>
	),
	text: <path d="M4 7V4h16v3M9 20h6M12 4v16" />,
	image: (
		<>
			<rect x="3" y="3" width="18" height="18" rx="2" />
			<circle cx="8.5" cy="8.5" r="1.5" />
			<path d="m21 15-5-5L5 21" />
		</>
	),
	layout: (
		<>
			<rect x="3" y="3" width="18" height="18" rx="2" />
			<path d="M3 9h18M9 21V9" />
		</>
	),
	menu: <path d="M3 6h18M3 12h18M3 18h18" />,
	navigation: (
		<>
			<path d="M3 5h18M3 12h12M3 19h8" />
		</>
	),
	search: (
		<>
			<circle cx="11" cy="11" r="8" />
			<path d="m21 21-4.3-4.3" />
		</>
	),
	external: (
		<>
			<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
			<path d="M15 3h6v6M10 14 21 3" />
		</>
	),
	plus: <path d="M12 5v14M5 12h14" />,
	pencil: (
		<>
			<path d="M12 20h9" />
			<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
		</>
	),
	trash: (
		<>
			<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
		</>
	),
	up: <path d="m18 15-6-6-6 6" />,
	down: <path d="m6 9 6 6 6-6" />,
	check: <path d="M20 6 9 17l-5-5" />,
	eye: (
		<>
			<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
			<circle cx="12" cy="12" r="3" />
		</>
	),
	logout: (
		<>
			<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
			<path d="m16 17 5-5-5-5M21 12H9" />
		</>
	),
	card: (
		<>
			<rect x="2" y="5" width="20" height="14" rx="2" />
			<path d="M2 10h20" />
			<path d="M6 15h4" />
		</>
	),
	check: <path d="m5 12 5 5L20 7" />,
	lock: (
		<>
			<rect x="3" y="11" width="18" height="11" rx="2" />
			<path d="M7 11V7a5 5 0 0 1 10 0v4" />
		</>
	),
	megaphone: (
		<>
			<path d="m3 11 18-5v12L3 14v-3z" />
			<path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
		</>
	),
	grid: (
		<>
			<rect x="3" y="3" width="7" height="7" rx="1" />
			<rect x="14" y="3" width="7" height="7" rx="1" />
			<rect x="3" y="14" width="7" height="7" rx="1" />
			<rect x="14" y="14" width="7" height="7" rx="1" />
		</>
	),
	star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z" />,
	clock: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7v5l3 2" />
		</>
	),
	play: (
		<>
			<rect x="2" y="5" width="20" height="14" rx="3" />
			<path d="m10 9 5 3-5 3z" />
		</>
	),
	help: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />
		</>
	),
	tabs: (
		<>
			<path d="M3 8h18v12H3z" />
			<path d="M3 8V4h6v4M9 4h6v4" />
		</>
	),
	columns: (
		<>
			<rect x="3" y="4" width="8" height="16" rx="1" />
			<rect x="13" y="4" width="8" height="16" rx="1" />
		</>
	),
};

export function Icon({ name, className = "h-5 w-5" }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			className={className}
		>
			{PATHS[name]}
		</svg>
	);
}
