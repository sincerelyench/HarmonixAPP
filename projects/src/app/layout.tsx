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
    default: '合拍AI · personal 社交 agent',
    template: '%s | 合拍AI',
  },
  description:
    '合拍AI 是你的 personal 社交 agent：先理解你，再按需求帮你找到合适的人——兴趣、搭子、共事、恋爱都可以。',
  keywords: ['合拍AI', 'personal 社交 agent', '找人', '自我探索', '社交匹配'],
  authors: [{ name: '合拍AI Team' }],
  generator: '合拍AI',
  openGraph: {
    title: '合拍AI · personal 社交 agent',
    description: '在合拍AI，先被理解，再遇见合适的人。',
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
