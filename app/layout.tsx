import type { Metadata, Viewport } from "next";
import { Archivo, Figtree } from "next/font/google";
import "./globals.css";
const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-display", display: "swap" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const description = "Seven AI agents plan, write and check your Roblox game's marketing each week. You approve what gets posted.";
export const metadata: Metadata = {
  metadataBase: new URL("https://element-rag-marketing.vercel.app"),
  title: { default: "Launchpad: a marketing team for your Roblox game", template: "%s | Launchpad" },
  description, openGraph: { title: "Launchpad: a marketing team for your Roblox game", description, type: "website" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4f7f5" }, { media: "(prefers-color-scheme: dark)", color: "#0e1511" }] };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${display.variable} ${body.variable}`}><body>{children}</body></html>;
}
