import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BRAND_NAME, BRAND_SUPPORT, BRAND_TAGLINE } from "@/lib/brand";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: {
    default: `${BRAND_NAME} · ${BRAND_TAGLINE}`,
    template: `%s | ${BRAND_NAME}`,
  },
  description: `${BRAND_TAGLINE}。${BRAND_SUPPORT}`,
  keywords: [BRAND_NAME, "personal 社交 agent", "日记", "推荐人", "找人", "搭子"],
  openGraph: {
    title: BRAND_NAME,
    description: BRAND_TAGLINE,
    locale: "zh_CN",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Noto+Sans+SC:wght@400;500;600&family=Noto+Serif+SC:wght@500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased min-h-screen text-foreground">{children}</body>
    </html>
  );
}
