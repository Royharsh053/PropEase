import type { Metadata } from "next";
import "./globals.css";
import { AutoTheme } from "./auto-theme";

export const metadata: Metadata = {
  title: "PropEase | Owner workspace",
  description: "Review your rental portfolio, combined electricity bills, and collections.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-IN" data-development={process.env.NODE_ENV === "development" || undefined}><body><AutoTheme />{children}</body></html>;
}
