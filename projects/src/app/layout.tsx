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
    default: '合拍实验室 · 婚恋咨询师',
    template: '%s | 合拍实验室',
  },
  description:
    '合拍实验室的 婚恋咨询师：陪你梳理自我认知，明确理想对象，提升吸引力，在对的时刻遇到对的人。',
  keywords: ['合拍实验室', '婚恋咨询', '婚恋咨询', '自我探索', '理想对象'],
  authors: [{ name: '合拍实验室 Team' }],
  generator: '合拍实验室',
  openGraph: {
    title: '合拍实验室 · 婚恋咨询师',
    description: '在合拍实验室，先成为更好的自己，再遇见合适的 Ta。',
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
