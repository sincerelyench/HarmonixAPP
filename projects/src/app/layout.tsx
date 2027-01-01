import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: {
    default: 'VIA · personal 社交 agent',
    template: '%s | VIA',
  },
  description: '先理解你，再帮你找到合适的人。',
  keywords: ['VIA', 'personal 社交 agent', '找人', '自我探索', '社交匹配'],
  authors: [{ name: 'VIA Team' }],
  generator: 'VIA',
  openGraph: {
    title: 'VIA · personal 社交 agent',
    description: '在 VIA，先被理解，再遇见合适的人。',
    locale: 'zh_CN',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="antialiased min-h-screen bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
