import { NextResponse } from "next/server";

// Mock candidate data with UUID IDs
const MOCK_CANDIDATES = [
  {
    id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    nickname: "林清",
    age: 29,
    gender: "female",
    avatar: null,
    bio: "喜欢阅读和旅行，希望找到一个能一起探索世界的人",
    profile: {
      appearance: "温柔知性，长发，喜欢穿简约风格的衣服",
      income: "互联网产品经理，年薪 30w+",
      personality: "温和、细心、有耐心，偶尔有点小固执",
      values: "重视家庭，但也希望保持个人空间和独立性",
      interests: ["阅读", "旅行", "瑜伽", "摄影"],
    },
  },
  {
    id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
    nickname: "苏然",
    age: 31,
    gender: "female",
    avatar: null,
    bio: "设计师，热爱艺术和生活美学",
    profile: {
      appearance: "气质优雅，短发，喜欢艺术感的穿搭",
      income: "自由设计师，收入稳定",
      personality: "创意丰富、感性、有同理心",
      values: "追求精神共鸣，物质要求不高",
      interests: ["艺术展", "咖啡", "写作", "电影"],
    },
  },
  {
    id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
    nickname: "陈悦",
    age: 27,
    gender: "female",
    avatar: null,
    bio: "医生，工作忙碌但渴望真诚的陪伴",
    profile: {
      appearance: "清爽干练，笑容温暖",
      income: "三甲医院医生，收入稳定",
      personality: "理性、负责、有担当",
      values: "家庭观念强，希望找理解医疗工作的人",
      interests: ["健身", "烹饪", "旅行"],
    },
  },
];

export async function GET() {
  // In a real app, this would query from database based on user preferences
  return NextResponse.json({ candidates: MOCK_CANDIDATES });
}
