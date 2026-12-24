import { NextResponse } from "next/server";

// Browser calls to /api/* are passed on to the backend from here, so the login
// cookie stays on this site (see src/lib/api.js). The visitor's IP goes along
// in x-client-ip, signed with PROXY_SECRET, so the backend's rate limits count
// each visitor separately instead of counting this server.
const BACKEND = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

export function proxy(request) {
	if (!BACKEND) return NextResponse.next();
	const target = new URL(request.nextUrl.pathname + request.nextUrl.search, BACKEND);
	const headers = new Headers(request.headers);
	// Never pass on values a visitor could have set themselves.
	headers.delete("x-client-ip");
	headers.delete("x-proxy-secret");
	const ip = (request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
	if (ip && process.env.PROXY_SECRET) {
		headers.set("x-client-ip", ip);
		headers.set("x-proxy-secret", process.env.PROXY_SECRET);
	}
	return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: "/api/:path*" };
