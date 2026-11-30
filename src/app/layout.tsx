import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/nunito";
import "@fontsource-variable/playfair-display";
import "./globals.css";

export const metadata: Metadata = {
  title: "menu-app",
  description: "QR table ordering for restaurants and cafes.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
