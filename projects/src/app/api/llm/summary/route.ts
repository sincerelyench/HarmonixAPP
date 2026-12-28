import { NextRequest, NextResponse } from "next/server";
import { Config, LLMClient } from "coze-coding-dev-sdk";
import { getDoubaoChatModel, getDoubaoSdkConfig } from "@/lib/ha2-ai-config";

export const runtime = "nodejs";
export const maxDuration = 60;

const SUMMARY_SYSTEM = `你是"合拍AI"的 personal 社交 agent。你刚刚完成了一次深度倾听，现在需要把对话提炼为结构化的用户画像。不要扮演婚恋咨询师。

档案必须覆盖三支柱：自我画像、理想对象/合作对象画像、关系与协作优先级排序。
提升计划（plan）初始项必须来自：self.growthPoints（自我短板）+ 吸引 ideal 所需补齐的特质；不要写无关通用模板。

请严格按以下 JSON 输出，不要输出其它文字：
{
  "self": {
    "relationship": "用户的婚恋状态与感情经历概述（1-2 句）",
    "personality": ["性格标签 1", "性格标签 2", "性格标签 3"],
    "coreIssue": "用户当前在亲密关系里最核心的议题（1 句）",
    "growthPoints": ["可提升点/短板 1", "可提升点 2", "可提升点 3"]
  },
  "ideal": {
    "archetype": "理想对象原型的命名（如：温暖知心型 / 灵魂共振型 / 并肩同行型）",
    "description": "对理想对象的整体描述（2-3 句）",
    "appearance": "对外貌/形象的简短描述（如：清秀温和）",
    "education": "对学历/教育背景的简短描述（未提及则写未提及）",
    "region": "对地域/同城等期待（未提及则写未提及）",
    "income": "对收入/物质条件的简短描述（如：15-25 万 / 收入稳定即可）",
    "personality": "对性格的简短描述（如：耐心包容、情绪稳定）",
    "values": "对价值观/生活方式的简短描述（如：家庭优先、重视成长）"
  },
  "priorities": ["婚恋优先级1（最重要）", "优先级2", "优先级3"],
  "plan": [
    { "title": "提升建议标题（须对应短板或吸引理想对象）", "priority": "P1", "detail": "具体的练习方式", "source": "self_weakness|ideal_attraction" }
  ]
}

要求：
- 只提炼画像、性格标签和解释。不要输出匹配分、排名或关系状态（pending、mutual、heartbeat）。评分和状态流转不在这次总结里。
- 标签要具体、可感知，避免"积极向上"这类空话。从故事和直接回答里保守推断，两种都算有效信息。
- 性格标签 3-5 个。
- 理想对象的 appearance / education / region / income / personality / values 必须根据用户原话推断；如果用户没提到相应信息，写"未提及"或做合理保守的补充（如"与用户当下水平相当"），不要凭空编造数据。
- priorities 3-5 项，按重要性降序。
- 提升计划 3-4 项，按 P1（先做）→ P2 → P3 排序；每项须能追溯到 growthPoints 或 ideal 吸引力缺口。
- 如果对话信息不足，相应字段返回合理但保守的内容。`;

const FALLBACK: Record<string, unknown> = {
  self: {
    relationship: "正在探索自己的婚恋期待",
    personality: ["真诚", "有反思能力", "对亲密关系认真"],
    coreIssue: "在亲密关系中希望被更稳定地回应",
    growthPoints: [
      "练习直接表达需求",
      "关注自己的情绪触发点",
      "建立清晰的边界感",
    ],
  },
  ideal: {
    archetype: "温暖知心型",
    description: "情绪稳定、愿意倾听、能在日常小事里给到安全感的伴侣。",
    appearance: "清秀温和，不张扬",
    education: "未提及",
    region: "未提及",
    income: "与用户当下水平相当，稳定即可",
    personality: "耐心包容、善于共情、愿意沟通",
    values: "重视家庭，对长期关系有期待",
  },
  priorities: ["情绪稳定与安全感", "沟通意愿", "长期承诺"],
  plan: [
    {
      title: "学习表达感受",
      priority: "P1",
      detail: '每天练习用"我感到…因为…"句式表达一件小事',
      source: "self_weakness",
    },
    {
      title: "练习稳定回应",
      priority: "P1",
      detail: "针对理想对象重视的倾听，做一次 10 分钟复述练习",
      source: "ideal_attraction",
    },
    {
      title: "设立边界小练习",
      priority: "P2",
      detail: "在一周内尝试一次温和地说「不」",
      source: "self_weakness",
    },
  ],
};

function safeParse(text: string): Record<string, unknown> | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    const cleaned = m[0].replace(/,\s*([}\]])/g, "$1").replace(/[\u0000-\u001F]+/g, " ");
    try {
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      profile?: { nickname?: string; age?: number; gender?: string };
      messages?: { role: "user" | "assistant"; content: string }[];
    } | null;

    if (!body) {
      return NextResponse.json({ error: "请求体为空" }, { status: 400 });
    }

    const profile = body.profile || {};
    const messages = (body.messages || []).filter((m) => m.content);

    if (messages.length === 0) {
      return NextResponse.json(
        { error: "对话内容为空，无法生成总结" },
        { status: 400 }
      );
    }

    // 构造简洁的对话摘要输入
    const convText = messages
      .slice(-20) // 取最近 20 条
      .map((m) =>
        m.role === "user"
          ? `${profile.nickname ?? "用户"}: ${m.content.slice(0, 400)}`
          : `AI: ${m.content.slice(0, 400)}`
      )
      .join("\n");

    const userPrompt = `用户：${profile.nickname ?? "?"}，${profile.age ?? "?"}岁\n\n对话：\n${convText}`;

    // 用更稳的小模型
    const client = new LLMClient(new Config(getDoubaoSdkConfig()));

    let text = "";
    try {
      const res = await client.invoke(
        [
          { role: "system", content: SUMMARY_SYSTEM },
          { role: "user", content: userPrompt },
        ],
        {
          model: getDoubaoChatModel(),
          temperature: 0.5,
        }
      );
      text = res?.content || "";
    } catch (llmErr) {
      console.error("[llm/summary] LLM 调用失败，使用兜底:", llmErr);
      return NextResponse.json({
        ...FALLBACK,
        _fallback: true,
        _reason: llmErr instanceof Error ? llmErr.message : "unknown",
      });
    }

    const parsed = safeParse(text);
    if (!parsed) {
      console.error("[llm/summary] JSON 解析失败，返回兜底:", text.slice(0, 200));
      return NextResponse.json({ ...FALLBACK, _fallback: true });
    }
    return NextResponse.json(parsed);
  } catch (e) {
    console.error("[llm/summary] 异常:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "服务器异常" },
      { status: 500 }
    );
  }
}
