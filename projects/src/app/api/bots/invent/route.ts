/**
 * Invent a custom home bot from a free-form requirement.
 * LLM may polish title/subtitle/opening/systemPrompt; heuristic fallback on failure.
 * Does not score matches or change match state.
 */
import { NextRequest, NextResponse } from "next/server";
import { Config, LLMClient, type Message } from "coze-coding-dev-sdk";
import { getDoubaoChatModel, getDoubaoSdkConfig } from "@/lib/ha2-ai-config";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  buildCustomBotOpening,
  buildCustomBotSystemPrompt,
  deriveCustomBotTitle,
  inventCustomBotLocal,
  type CustomHomeBot,
} from "@/lib/home-bots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type InventFields = {
  title?: string;
  subtitle?: string;
  opening?: string;
  systemPrompt?: string;
};

function parseInventJson(text: string): InventFields | null {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence ? fence[1].trim() : trimmed;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as InventFields;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function inventWithLlm(requirement: string): Promise<InventFields | null> {
  const client = new LLMClient(new Config(getDoubaoSdkConfig()));
  const messages: Message[] = [
    {
      role: "system",
      content:
        "你是合拍实验室的助手命名器。根据用户需求生成一个自定义对话助手的元数据。" +
        "只输出 JSON，不要打匹配分、不要改关系状态。字段：title(≤12字)、subtitle(≤40字)、opening(开场白≤80字)、systemPrompt(人设提示≤400字)。",
    },
    {
      role: "user",
      content: `用户需求：${requirement}\n请生成 JSON。`,
    },
  ];
  let buf = "";
  const gen = client.stream(messages, {
    model: getDoubaoChatModel(),
    temperature: 0.4,
    streaming: true,
  });
  for await (const chunk of gen) {
    const c = chunk.content;
    if (typeof c === "string") buf += c;
    else if (Array.isArray(c)) {
      buf += c
        .map((p) => (typeof p === "object" && p && "text" in p ? String(p.text) : ""))
        .join("");
    }
  }
  return parseInventJson(buf);
}

export async function POST(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

    const body = (await request.json().catch(() => null)) as {
      requirement?: string;
    } | null;
    const requirement = typeof body?.requirement === "string" ? body.requirement.trim() : "";
    if (requirement.length < 2) {
      return NextResponse.json({ error: "请描述你需要的助手" }, { status: 400 });
    }
    if (requirement.length > 500) {
      return NextResponse.json({ error: "描述请控制在 500 字以内" }, { status: 400 });
    }

    const local = inventCustomBotLocal(requirement);
    let bot: CustomHomeBot = local;
    let polished = false;

    try {
      const fields = await inventWithLlm(requirement);
      if (fields) {
        const title = (fields.title || "").trim().slice(0, 12) || deriveCustomBotTitle(requirement);
        const subtitle =
          (fields.subtitle || "").trim().slice(0, 48) || requirement.slice(0, 48);
        const systemPrompt =
          (fields.systemPrompt || "").trim().slice(0, 4000) ||
          buildCustomBotSystemPrompt(title, requirement);
        const opening =
          (fields.opening || "").trim().slice(0, 200) ||
          buildCustomBotOpening(title, requirement);
        bot = {
          ...local,
          title,
          subtitle,
          systemPrompt,
          opening,
        };
        polished = true;
      }
    } catch (err) {
      console.warn("[bots/invent] LLM polish skipped", err);
    }

    return NextResponse.json({ bot, polished });
  } catch (error) {
    console.error("[bots/invent] POST", error);
    return NextResponse.json({ error: "创建失败" }, { status: 500 });
  }
}
