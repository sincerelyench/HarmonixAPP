/**
 * Deterministic connectors / memory helpers (client + server safe).
 *
 * - extractConversationMemories: pulls explicit preferences / focus points
 *   from the user's own sentence (no LLM scoring, no speculation).
 * - detectConnectorNeed: decides when a message truly needs a connector
 *   scope so progressive authorization can ask for only that scope.
 */

import {
  findConnector,
  findScope,
  type ConnectorId,
  type ConnectorRegion,
  type MemoryKind,
} from "@/lib/connectors";

export type ExtractedMemory = { kind: MemoryKind; content: string };

export type DetectedConnectorNeed = {
  connectorId: ConnectorId;
  scopeId: string;
  reason: string;
};

const SENSITIVE_RE =
  /(\d{6,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|https?:\/\/|身份证|银行卡|密码|验证码)/;

const QUESTION_RE =
  /(吗|呢|么|是不是|要不要|该不该|怎么|如何|为什么|什么|哪个|哪里|多少|能否|可不可以)[？?\s]*$/;

export function looksSensitive(text: string): boolean {
  return SENSITIVE_RE.test(text);
}

const SENTENCE_SPLIT_RE = /[。！？!?；;\n，,]+/;

/**
 * Extract explicit preference / focus / habit clauses from a user turn.
 * Conservative: only first-person statements, no questions, no sensitive data.
 */
export function extractConversationMemories(text: string, max = 2): ExtractedMemory[] {
  const raw = text.trim();
  if (!raw || raw.length < 4 || looksSensitive(raw)) return [];
  const sentences = raw
    .split(SENTENCE_SPLIT_RE)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: ExtractedMemory[] = [];
  const seen = new Set<string>();
  const push = (kind: MemoryKind, clause: string) => {
    const content = clause
      .replace(/^我(?:呢|吧|呀|啊)?/, "")
      .replace(/^[，,、\s]+/, "")
      .trim()
      .slice(0, 100);
    if (content.length < 3 || looksSensitive(content)) return;
    const key = `${kind}:${content}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind, content });
  };

  for (const sentence of sentences) {
    if (out.length >= max) break;
    if (QUESTION_RE.test(sentence) || /[？?]$/.test(sentence)) continue;
    if (!sentence.startsWith("我")) continue;

    if (
      /^我(?:最近|这阵子|近期|目前|现在|正在|在(?:准备|学|找|忙|做|写|改|练|计划|考虑)|准备|打算|计划|想要|想|关注|在意)/.test(
        sentence,
      )
    ) {
      push("focus", sentence);
      continue;
    }
    if (
      /^我(?:更|很|比较|挺|特别|最|一直|平时|通常|一般|不太|不|蛮)?(?:喜欢|偏好|爱|爱吃|爱喝|爱看|热爱|不喜欢|讨厌|受不了|反感)/.test(
        sentence,
      )
    ) {
      push("preference", sentence);
      continue;
    }
    if (/^我(?:平时|通常|一般|习惯|经常|总是|每天|每周)/.test(sentence)) {
      push("context", sentence);
    }
  }
  return out;
}

const SCOPE_KEYWORD_RULES: Array<{ scopeId: string; re: RegExp }> = [
  { scopeId: "calendar", re: /日历|日程|会议|行程|约会|安排/ },
  { scopeId: "docs", re: /文档|云文档|笔记|page|pages/i },
  { scopeId: "sheets", re: /表格|sheet/i },
  { scopeId: "messages", re: /消息|群聊|聊天记录|通知/ },
  { scopeId: "mail", re: /邮件|邮箱|收件箱|gmail/i },
  { scopeId: "pages", re: /页面|笔记|page|pages/i },
  { scopeId: "tasks", re: /任务|待办|数据库|database/i },
  { scopeId: "drive", re: /云盘|网盘|drive|文件/i },
  { scopeId: "repos", re: /仓库|repo|代码|项目/i },
  { scopeId: "issues", re: /issue|pull request|\bpr\b/i },
];

function pickScope(
  connectorId: ConnectorId,
  text: string,
): { scopeId: string; reason: string } | null {
  const connector = findConnector(connectorId);
  if (!connector) return null;
  for (const rule of SCOPE_KEYWORD_RULES) {
    if (!connector.scopes.some((s) => s.id === rule.scopeId)) continue;
    if (rule.re.test(text)) {
      const scope = connector.scopes.find((s) => s.id === rule.scopeId)!;
      return {
        scopeId: scope.id,
        reason: `需要读取你的${connector.label}「${scope.label}」摘要来回答。`,
      };
    }
  }
  const fallback = findScope(connectorId, connector.defaultScopeId)?.scope;
  if (!fallback) return null;
  return {
    scopeId: fallback.id,
    reason: `需要读取你的${connector.label}「${fallback.label}」摘要来回答。`,
  };
}

const NEGATED_RE = /(不用|不需要|不要|别|无需)(帮我)?(查|看|读取|同步|整理|提醒)/;

/**
 * Progressive authorization trigger: only ask for a specific connector
 * scope when the message explicitly needs that kind of info.
 */
export function detectConnectorNeed(
  text: string,
  region: ConnectorRegion,
): DetectedConnectorNeed | null {
  const raw = text.trim();
  if (!raw || raw.length < 3 || NEGATED_RE.test(raw)) return null;

  const explicit: Array<{ re: RegExp; id: ConnectorId }> = [
    { re: /飞书|feishu|lark/i, id: "feishu" },
    { re: /钉钉|dingtalk/i, id: "dingtalk" },
    { re: /腾讯文档|tencent\s*docs?/i, id: "tencent_docs" },
    { re: /github/i, id: "github" },
    { re: /notion/i, id: "notion" },
    { re: /google\s*(日历|calendar|gmail|drive|云盘)|谷歌日历|谷歌云盘|gmail/i, id: "google" },
  ];
  for (const rule of explicit) {
    if (!rule.re.test(raw)) continue;
    const connector = findConnector(rule.id);
    if (!connector || connector.region !== region) continue;
    const picked = pickScope(rule.id, raw);
    if (!picked) continue;
    return { connectorId: rule.id, scopeId: picked.scopeId, reason: picked.reason };
  }

  // Generic calendar / docs / mail needs map to the current region's provider.
  if (
    /(查|看|安排|提醒|添加|同步|整理).{0,6}(日历|日程|会议|行程)|我(?:的|今天|明天|这周).{0,6}(日历|日程|会议|行程)/.test(
      raw,
    )
  ) {
    const connectorId: ConnectorId = region === "intl" ? "google" : "feishu";
    const scopeId = "calendar";
    const found = findScope(connectorId, scopeId);
    if (found) {
      return {
        connectorId,
        scopeId,
        reason: `需要读取你的${found.connector.label}「${found.scope.label}」摘要来回答。`,
      };
    }
  }
  if (
    /(查|找|看|读|总结|整理).{0,6}(文档|笔记|表格)|我(?:的|最近的).{0,6}(文档|笔记)/.test(raw)
  ) {
    const connectorId: ConnectorId = region === "intl" ? "notion" : "tencent_docs";
    const scopeId = region === "intl" ? "pages" : "docs";
    const found = findScope(connectorId, scopeId);
    if (found) {
      return {
        connectorId,
        scopeId,
        reason: `需要读取你的${found.connector.label}「${found.scope.label}」摘要来回答。`,
      };
    }
  }
  if (/(查|看|整理|总结).{0,6}(邮件|邮箱)|收件箱|我的邮箱/.test(raw)) {
    const mailMatch = /邮箱/.test(raw);
    const connectorId: ConnectorId = region === "intl" && !mailMatch ? "google" : "email";
    const scopeId = connectorId === "google" ? "gmail" : "mail";
    const found = findScope(connectorId, scopeId);
    if (found) {
      return {
        connectorId,
        scopeId,
        reason: `需要读取你的${found.connector.label}「${found.scope.label}」摘要来回答。`,
      };
    }
  }
  return null;
}
