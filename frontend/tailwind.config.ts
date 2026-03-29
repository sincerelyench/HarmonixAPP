import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#8B3A3A",   // 深玫瑰红 — 主按钮、活动状态
          light:   "#C4786B",   // 柔玫瑰 — 副标题、标签文字
          bg:      "#F9F0EF",   // 粉米色 — 卡片背景
          muted:   "#F2E8E8",   // 淡粉 — badge 背景
        },
        surface: {
          card:   "#FFFFFF",
          subtle: "#F4F6FA",    // section 背景
          page:   "#F2F5F9",
        },
      },
      fontFamily: {
        sans: [
          "SF Pro Text",
          "PingFang SC",
          "-apple-system",
          "BlinkMacSystemFont",
          "Helvetica Neue",
          "sans-serif",
        ],
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      boxShadow: {
        card: "0 2px 12px rgba(15,23,42,0.07)",
        "card-md": "0 4px 24px rgba(15,23,42,0.10)",
        phone: "0 24px 70px rgba(15,23,42,0.18)",
      },
    },
  },
  plugins: [],
} satisfies Config;
