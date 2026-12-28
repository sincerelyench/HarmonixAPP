import { NextRequest, NextResponse } from "next/server";
import { Config, LLMClient } from "coze-coding-dev-sdk";
import { getDoubaoChatModel, getDoubaoSdkConfig } from "@/lib/ha2-ai-config";

const SYSTEM_PROMPT = `你是"合拍AI"中的认知提取助手。请阅读用户与 personal 社交 agent 的对话历史，提取助手对用户的最新认知。

请严格按 JSON 输出，不要输出其它文字。结构：
{
  "self": { "tags": ["性格标签", "状态标签"], "detail": "一段对用户的简短洞察" },
  "ideal": { "tags": ["理想对象标签"] },
  "priority": { "tags": ["婚恋优先级"] },
  "improvement": { "tags": ["可提升点"] }
}

要求：
- 只提取对话中明确或强烈暗示的内容；不要无中生有。
- 每个维度最多 5 个标签；如果还没有相关信息，对应字段返回空数组。
- 标签要简短、具体、可感知（如"内向偏敏感"、"希望对方情绪稳定"），不要抽象的形容词堆叠。
- detail 字段只在 self 维度下输出 1-2 句，描述用户当前最可能的核心议题。`;

export const runtime = "nodejs";
export const maxDuration = 30;

type Msg = { role: "user" | "assistant"; content: string };

function isMsg(v: unknown): v is Msg {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as Msg).content === "string" &&
    ((v as Msg).role === "user" || (v as Msg).role === "assistant")
  );
}

function safeParseJson<T = Record<string, unknown>>(text: string): T | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    const cleaned = m[0]
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\u0000-\u001F]+/g, " ");
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      return null;
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      messages?: { role: string; content: string }[];
    } | null;

    const raw = Array.isArray(body?.messages) ? body!.messages : [];
    const userMessages: Msg[] = raw.filter(isMsg);
    if (userMessages.length === 0) {
      return NextResponse.json({});
    }

    // 取最近 12 条，控制 token
    const sliced = userMessages.slice(-12).map((m) => ({
      role: m.role,
      content: m.content.length > 600 ? m.content.slice(0, 600) : m.content,
    }));

    const client = new LLMClient(new Config(getDoubaoSdkConfig()));

    const res = await client.invoke(
      [
        { role: "system", content: SYSTEM_PROMPT },
        ...sliced,
      ],
      {
        model: getDoubaoChatModel(),
        temperature: 0.4,
      }
    );

    const text = res?.content || "";
    const parsed = safeParseJson(text);
    if (!parsed) {
      console.error("[llm/insight] 解析失败:", text.slice(0, 200));
      return NextResponse.json({});
    }
    return NextResponse.json(parsed);
  } catch (e) {
    console.error("[llm/insight] error", e);
    return NextResponse.json({});
  }
}
