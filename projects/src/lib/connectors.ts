/**
 * Connector catalog + memory model for ha2.
 *
 * Two memory paths:
 * 1) Authorized connectors (feishu/dingtalk/tencent_docs/email for CN;
 *    Google/Notion/GitHub for INTL) — progressive, scope-level authorization.
 * 2) Daily conversation preferences / focus points.
 *
 * Hard boundary: memory informs plans & wording only — never creates
 * authorization, never changes matching state. Unauthorized scopes must not
 * be read or fabricated. Real OAuth credentials are configured server-side
 * via env; without them a grant is recorded but no data is read/synced.
 */

export type ConnectorRegion = "cn" | "intl";

export type ConnectorId =
  | "feishu"
  | "dingtalk"
  | "tencent_docs"
  | "email"
  | "google"
  | "notion"
  | "github";

export type ConnectorScopeStatus =
  | "not_requested"
  | "pending"
  | "granted"
  | "denied"
  | "revoked";

export type ConnectorScopeDef = {
  id: string;
  label: string;
  description: string;
  /** What kind of summary may be read when granted (minimized). */
  dataKind: string;
};

export type ConnectorDef = {
  id: ConnectorId;
  region: ConnectorRegion;
  label: string;
  vendor: string;
  summary: string;
  /** Default scope when the need is generic. */
  defaultScopeId: string;
  scopes: ConnectorScopeDef[];
  /** Server-side env keys required for real OAuth/sync. */
  envKeys: string[];
};

export const CONNECTOR_REGION_LABELS: Record<ConnectorRegion, string> = {
  cn: "国内版",
  intl: "国际版",
};

export const CONNECTOR_CATALOG: ConnectorDef[] = [
  {
    id: "feishu",
    region: "cn",
    label: "飞书",
    vendor: "字节跳动",
    summary: "日程、云文档与消息摘要；按范围渐进授权。",
    defaultScopeId: "messages",
    envKeys: ["FEISHU_APP_ID", "FEISHU_APP_SECRET"],
    scopes: [
      {
        id: "calendar",
        label: "日历与日程",
        description: "读取你的日程/会议安排摘要，用于规划与提醒。",
        dataKind: "日程摘要",
      },
      {
        id: "docs",
        label: "云文档",
        description: "读取你授权文档的标题与摘要，不读取无关文档。",
        dataKind: "文档摘要",
      },
      {
        id: "messages",
        label: "消息与群聊摘要",
        description: "读取与你有直接关系的消息摘要，不读取完整聊天记录。",
        dataKind: "消息摘要",
      },
    ],
  },
  {
    id: "dingtalk",
    region: "cn",
    label: "钉钉",
    vendor: "阿里巴巴",
    summary: "日程、文档与消息摘要；按范围渐进授权。",
    defaultScopeId: "messages",
    envKeys: ["DINGTALK_CLIENT_ID", "DINGTALK_CLIENT_SECRET"],
    scopes: [
      {
        id: "calendar",
        label: "日历与日程",
        description: "读取你的日程/会议安排摘要。",
        dataKind: "日程摘要",
      },
      {
        id: "docs",
        label: "文档与待办",
        description: "读取你授权文档/待办的摘要。",
        dataKind: "文档摘要",
      },
      {
        id: "messages",
        label: "消息摘要",
        description: "读取与你有直接关系的消息摘要。",
        dataKind: "消息摘要",
      },
    ],
  },
  {
    id: "tencent_docs",
    region: "cn",
    label: "腾讯文档",
    vendor: "腾讯",
    summary: "在线文档与表格摘要；按范围渐进授权。",
    defaultScopeId: "docs",
    envKeys: ["TENCENT_DOCS_CLIENT_ID", "TENCENT_DOCS_CLIENT_SECRET"],
    scopes: [
      {
        id: "docs",
        label: "在线文档",
        description: "读取你授权文档的标题与摘要。",
        dataKind: "文档摘要",
      },
      {
        id: "sheets",
        label: "在线表格",
        description: "读取你授权表格的结构与摘要（不含无关单元格）。",
        dataKind: "表格摘要",
      },
    ],
  },
  {
    id: "email",
    region: "cn",
    label: "邮箱",
    vendor: "邮箱服务",
    summary: "邮件与日程邀请摘要；按范围渐进授权。",
    defaultScopeId: "mail",
    envKeys: ["EMAIL_OAUTH_CLIENT_ID", "EMAIL_OAUTH_CLIENT_SECRET"],
    scopes: [
      {
        id: "mail",
        label: "邮件摘要",
        description: "读取近期邮件主题与摘要，不读取附件正文。",
        dataKind: "邮件摘要",
      },
      {
        id: "calendar",
        label: "日程邀请",
        description: "读取邮件中的日程邀请摘要。",
        dataKind: "日程摘要",
      },
    ],
  },
  {
    id: "google",
    region: "intl",
    label: "Google",
    vendor: "Google",
    summary: "Google Calendar / Gmail / Drive 摘要；按范围渐进授权。",
    defaultScopeId: "calendar",
    envKeys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    scopes: [
      {
        id: "calendar",
        label: "Calendar 日历",
        description: "读取你的日历/会议安排摘要。",
        dataKind: "日程摘要",
      },
      {
        id: "gmail",
        label: "Gmail 邮件",
        description: "读取近期邮件主题与摘要。",
        dataKind: "邮件摘要",
      },
      {
        id: "drive",
        label: "Drive 云盘",
        description: "读取你授权文件的标题与摘要。",
        dataKind: "文件摘要",
      },
    ],
  },
  {
    id: "notion",
    region: "intl",
    label: "Notion",
    vendor: "Notion",
    summary: "页面与数据库/任务摘要；按范围渐进授权。",
    defaultScopeId: "pages",
    envKeys: ["NOTION_CLIENT_ID", "NOTION_CLIENT_SECRET"],
    scopes: [
      {
        id: "pages",
        label: "页面与笔记",
        description: "读取你授权页面的标题与摘要。",
        dataKind: "页面摘要",
      },
      {
        id: "tasks",
        label: "数据库与任务",
        description: "读取你授权数据库/任务条目的摘要。",
        dataKind: "任务摘要",
      },
    ],
  },
  {
    id: "github",
    region: "intl",
    label: "GitHub",
    vendor: "GitHub",
    summary: "仓库活动与 Issue/PR 摘要；按范围渐进授权。",
    defaultScopeId: "repos",
    envKeys: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
    scopes: [
      {
        id: "repos",
        label: "仓库活动",
        description: "读取你授权仓库的提交/发布活动摘要。",
        dataKind: "仓库活动摘要",
      },
      {
        id: "issues",
        label: "Issue 与 PR",
        description: "读取指派给你或你参与的 Issue/PR 摘要。",
        dataKind: "Issue/PR 摘要",
      },
    ],
  },
];

export const CONNECTOR_MEMORY_BOUNDARY = {
  title: "连接器与记忆边界",
  body: "记忆有两条路径：一是用户授权连接器后按范围导入的摘要；二是日常对话里积累的偏好与关注点。两者都只提供信息、影响方案与措辞，不产生任何行动授权，不得据此改匹配状态或自行放行代办。未授权范围不得读取或编造；可逐项查看与撤回，撤回连接器范围授权会同步清理该范围导入的记忆。",
} as const;

export const CONNECTOR_PRIVACY_NOTE =
  "采用渐进式授权：只有真正需要某项信息时才按范围请求权限；可逐项批准、拒绝或撤回。服务端未配置某连接器 OAuth 凭证时，仅记录你的授权选择，不会读取或同步任何真实数据。";

export type ConnectorScopeState = ConnectorScopeDef & {
  status: ConnectorScopeStatus;
  reason?: string;
  requestedAt?: number;
  decidedAt?: number;
  grantedAt?: number;
  revokedAt?: number;
};

export type ConnectorView = {
  id: ConnectorId;
  region: ConnectorRegion;
  label: string;
  vendor: string;
  summary: string;
  configured: boolean;
  scopes: ConnectorScopeState[];
};

export type ConnectorRequest = {
  connectorId: ConnectorId;
  connectorLabel: string;
  scopeId: string;
  scopeLabel: string;
  scopeDescription: string;
  reason: string;
  status: "pending";
  configured: boolean;
};

export type MemorySource = "connector" | "conversation" | "manual";

export type MemoryKind = "preference" | "focus" | "context" | "skill";

export type MemoryItem = {
  id: string;
  source: MemorySource;
  connectorId?: string;
  scopeId?: string;
  kind: MemoryKind;
  content: string;
  confirmed: boolean;
  createdAt: number;
  updatedAt: number;
};

export const MEMORY_KINDS: MemoryKind[] = ["preference", "focus", "context", "skill"];

export function isMemoryKind(value: unknown): value is MemoryKind {
  return typeof value === "string" && (MEMORY_KINDS as string[]).includes(value);
}

export function normalizeRegion(value: unknown): ConnectorRegion {
  return value === "intl" ? "intl" : "cn";
}

export function connectorsForRegion(region: ConnectorRegion): ConnectorDef[] {
  return CONNECTOR_CATALOG.filter((c) => c.region === region);
}

export function findConnector(id: unknown): ConnectorDef | undefined {
  if (typeof id !== "string") return undefined;
  return CONNECTOR_CATALOG.find((c) => c.id === id);
}

export function findScope(
  connectorId: unknown,
  scopeId: unknown,
): { connector: ConnectorDef; scope: ConnectorScopeDef } | undefined {
  const connector = findConnector(connectorId);
  if (!connector || typeof scopeId !== "string") return undefined;
  const scope = connector.scopes.find((s) => s.id === scopeId);
  if (!scope) return undefined;
  return { connector, scope };
}

export function connectorLabel(id: string | undefined): string {
  if (!id) return "";
  return findConnector(id)?.label ?? id;
}

export function scopeLabel(connectorId: string | undefined, scopeId: string | undefined): string {
  const found = findScope(connectorId, scopeId);
  return found?.scope.label ?? scopeId ?? "";
}

export function connectorStatusLabel(status: ConnectorScopeStatus): string {
  switch (status) {
    case "not_requested":
      return "未请求";
    case "pending":
      return "待审批";
    case "granted":
      return "已授权";
    case "denied":
      return "已拒绝";
    case "revoked":
      return "已撤回";
  }
}

export function memorySourceLabel(source: MemorySource): string {
  switch (source) {
    case "connector":
      return "连接器";
    case "conversation":
      return "日常对话";
    case "manual":
      return "手动确认";
  }
}

export function memoryKindLabel(kind: MemoryKind): string {
  switch (kind) {
    case "preference":
      return "偏好";
    case "focus":
      return "关注点";
    case "context":
      return "近况";
    case "skill":
      return "Skills";
  }
}

/**
 * Deterministic memory brief injected into chat context.
 * Memory informs wording/plans only — never authorization.
 */
export function buildMemoryBrief(items: MemoryItem[]): string {
  const rows = items.filter((i) => i.confirmed).slice(0, 12);
  if (!rows.length) return "";
  const lines = rows.map((i) => {
    const conn =
      i.source === "connector"
        ? ` · ${connectorLabel(i.connectorId)}${i.scopeId ? `/${scopeLabel(i.connectorId, i.scopeId)}` : ""}`
        : "";
    return `- [${memorySourceLabel(i.source)}${conn}｜${memoryKindLabel(i.kind)}] ${i.content.slice(0, 120)}`;
  });
  return [
    "【记忆材料 · 连接器授权 + 日常对话 · 只提供信息】",
    "以下记忆只影响方案、措辞与优先级；不产生任何行动授权，不得据此改匹配状态或自行放行代办；未列出的连接器数据视为未授权，不得读取或编造。",
    ...lines,
  ].join("\n");
}
