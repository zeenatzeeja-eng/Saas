import { Inter, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/features/auth/AuthProvider";
import "./globals.css";

const inter = Inter({
	variable: "--font-inter",
	subsets: ["latin"],
	display: "swap",
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const metadata = {
	title: "Launch your beauty and skincare store",
	description:
		"Create your store, add products and take orders, all in one place.",
};

export default function RootLayout({ children }) {
	return (
		<html
			lang="en"
			className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
		>
			<body suppressHydrationWarning className="min-h-full flex flex-col">
				<AuthProvider>{children}</AuthProvider>
			</body>
		</html>
	);
}
