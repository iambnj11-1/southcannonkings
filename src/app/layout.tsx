import type { Metadata } from "next";
import "./globals.css";
import "./screens.css";

// Every screen shows live player state (cash, Energy, health), so nothing may be cached or prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "South Cannon Kings",
  description: "A neo-noir browser RPG set in South Cannon.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
