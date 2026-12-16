import type { Metadata, Viewport } from "next";
import { Analytics } from "@/components/Analytics";
import { ConsentDefaults } from "@/components/ConsentDefaults";
import { GoogleTagManager } from "@/components/GoogleTagManager";
import { WEBMCP_REGISTER_SCRIPT } from "@/lib/agents/webmcp-script";
import { getGtmContainerId } from "@/lib/tracking";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://thekpiplus.com"),
  title: {
    default: "The KPI Plus",
    template: "%s",
  },
  description: "Hospitality performance and growth partner based in Phuket.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.webp", type: "image/webp" },
    ],
    apple: [{ url: "/favicon.webp", sizes: "180x180", type: "image/webp" }],
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  alternates: {
    types: {
      "application/rss+xml": "https://thekpiplus.com/insights/rss.xml",
      "text/markdown": "https://thekpiplus.com/",
      "text/plain": "https://thekpiplus.com/llms.txt",
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B6660",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const gtmId = await getGtmContainerId();

  return (
    <html lang="th" suppressHydrationWarning>
      <head>
        <ConsentDefaults />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="preload"
          href="/fonts/noto-sans-thai/NotoSansThai.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link rel="describedby" href="/llms.txt" />
        <script dangerouslySetInnerHTML={{ __html: WEBMCP_REGISTER_SCRIPT }} />
      </head>
      <body>
        <GoogleTagManager id={gtmId} />
        {children}
        <Analytics gtmConfigured={Boolean(gtmId)} />
      </body>
    </html>
  );
}
