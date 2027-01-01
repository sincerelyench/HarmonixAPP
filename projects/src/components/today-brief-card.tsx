"use client";

import { useState } from "react";
import {
  Activity,
  AlarmClock,
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CloudSun,
  FolderOpen,
  Images,
  LocateFixed,
  Loader2,
  MapPin,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { CityField } from "@/components/city-field";
import type { TodayBrief, TodayPermissions } from "@/lib/today";

type ToggleKey =
  | "notifications"
  | "messages"
  | "interests"
  | "calendar"
  | "contacts"
  | "callLogs"
  | "alarms"
  | "sms"
  | "health"
  | "photos"
  | "files"
  | "appUsage";

type Props = {
  brief: TodayBrief | null;
  loading: boolean;
  error?: boolean;
  focus?: { title: string; detail?: string } | null;
  city: string;
  permissions: Required<TodayPermissions>;
  locationLoading?: boolean;
  onRefresh: () => void;
  onChat: (text: string) => void;
  onSaveCity: (city: string) => void;
  onGrantLocation: () => void;
  onTogglePermission: (key: ToggleKey, value: boolean) => void;
};

const CATEGORY_STYLE: Record<string, string> = {
  社交: "bg-[#B5A8F7]/15 text-[#B5A8F7]",
  穿搭: "bg-[#B5A8F7]/20 text-[#B5A8F7]",
  其他: "bg-white/10 text-[#c2c9dc]",
};

export function TodayBriefCard({
  brief,
  loading,
  error,
  focus,
  city,
  permissions,
  locationLoading,
  onRefresh,
  onChat,
  onSaveCity,
  onGrantLocation,
  onTogglePermission,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingCity, setEditingCity] = useState(false);
  const [pendingCity, setPendingCity] = useState(city);
  const [showPermissions, setShowPermissions] = useState(false);
  const activeFocus = brief?.focus ?? focus ?? null;
  const activeCity = city || brief?.city || "";
  const hasSecondary =
    Boolean(brief?.summary) ||
    Boolean(brief?.suggestions.some((s) => s.body)) ||
    Boolean(brief?.task?.reason) ||
    Boolean(brief && brief.recentSignals.length > 0) ||
    Boolean(brief && brief.news.length > 0);

  return (
    <div
      className="ha2-today-brief mx-4 mb-1.5 max-h-[50dvh] shrink-0 overflow-y-auto overscroll-contain rounded-xl bg-white/[0.05] px-3 py-2 backdrop-blur-md"
      data-ha2-today-brief=""
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="flex min-w-0 items-center gap-1.5 text-left"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
        >
          <CloudSun className="h-3.5 w-3.5 shrink-0 text-[#B5A8F7]" />
          <span className="text-[11px] font-semibold text-[#F5F7FF]">今日</span>
          {brief ? (
            <span className="truncate text-[10px] text-[#a5adc2]">
              {brief.date}
              {activeCity ? ` · ${activeCity}` : ""}
            </span>
          ) : (
            <span className="text-[10px] text-[#a5adc2]">今日简报</span>
          )}
        </button>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setShowPermissions((v) => !v)}
            className={`inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10px] ${
              showPermissions
                ? "bg-[#B5A8F7]/15 text-[#B5A8F7]"
                : "text-[#a5adc2] hover:bg-white/5 hover:text-[#B5A8F7]"
            }`}
            aria-label="授权与隐私"
          >
            <ShieldCheck className="h-3 w-3" />
            授权
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#a5adc2] hover:bg-white/5 hover:text-[#B5A8F7] disabled:opacity-40"
            aria-label="刷新今日简报"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#a5adc2] hover:bg-white/5"
            aria-label={collapsed ? "展开今日简报" : "收起今日简报"}
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && showPermissions ? (
        <div className="mt-1.5 max-h-[28dvh] space-y-1 overflow-y-auto rounded-lg bg-white/[0.04] px-2.5 py-2">
          <p className="text-[10px] text-[#a5adc2]">
            像小程序一样，由你决定 Today 能获取哪些信息；随时可以关掉。
          </p>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <LocateFixed className="h-3 w-3 shrink-0 text-[#B5A8F7]" />
              <span className="text-[11px] text-[#F5F7FF]">位置</span>
              <span className="truncate text-[10px] text-[#7c859c]">天气 + 本地新闻</span>
            </div>
            <button
              type="button"
              disabled={locationLoading}
              onClick={onGrantLocation}
              className="shrink-0 rounded-full bg-[#B5A8F7]/15 px-2 py-0.5 text-[10px] font-semibold text-[#B5A8F7] disabled:opacity-40"
            >
              {locationLoading ? "定位中…" : permissions.location ? "重新定位" : "授权定位"}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <Bell className="h-3 w-3 shrink-0 text-[#B5A8F7]" />
              <span className="text-[11px] text-[#F5F7FF]">通知</span>
              <span className="truncate text-[10px] text-[#7c859c]">每天提醒今日建议</span>
            </div>
            <button
              type="button"
              onClick={() => onTogglePermission("notifications", !permissions.notifications)}
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                permissions.notifications
                  ? "bg-[#B5A8F7]/25 text-[#B5A8F7]"
                  : "bg-white/10 text-[#a5adc2]"
              }`}
            >
              {permissions.notifications ? "已开启" : "开启"}
            </button>
          </div>
          {(
            [
              ["messages", "最近消息", "生成当天建议", MessageSquare],
              ["interests", "兴趣喜好", "筛选关心的本地新闻", Sparkles],
              ["calendar", "日历", "日程与空闲时间", CalendarDays],
              ["contacts", "联系人", "重要的人与社交建议", Users],
              ["callLogs", "通话记录", "联系频率与最近互动", PhoneCall],
              ["alarms", "闹钟", "提醒时间与作息", AlarmClock],
              ["sms", "短信", "读取短信内容辅助理解近况", MessageSquare],
              ["health", "运动健康", "步数、运动与作息状态", Activity],
              ["photos", "相册", "照片数量、时间范围与地点摘要", Images],
              ["files", "本地文件", "用户主动选择的文件摘要", FolderOpen],
              ["appUsage", "应用使用时长", "各 App 使用分钟数", BarChart3],
            ] as const
          ).map(([key, label, desc, Icon]) => {
            const on = permissions[key];
            return (
              <div key={key} className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Icon className="h-3 w-3 shrink-0 text-[#B5A8F7]" />
                  <span className="text-[11px] text-[#F5F7FF]">{label}</span>
                  <span className="truncate text-[10px] text-[#7c859c]">{desc}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePermission(key, !on)}
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    on ? "bg-[#B5A8F7]/15 text-[#B5A8F7]" : "bg-white/10 text-[#a5adc2]"
                  }`}
                >
                  {on ? "已授权" : "未授权"}
                </button>
              </div>
            );
          })}
          <p className="text-[9px] leading-snug text-[#7c859c]">
            日历 / 联系人 / 通话记录 / 闹钟 / 短信 / 运动健康 / 相册 / 本地文件 / 应用使用时长：网页端只会记录你的授权，实际读取需在小程序或原生端授权后生效。
          </p>
        </div>
      ) : null}

      {collapsed ? null : loading && !brief ? (
        <p className="mt-1.5 flex items-center gap-2 text-[11px] text-[#a5adc2]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B5A8F7]" />
          正在看天气、本地新闻和你的最近消息…
        </p>
      ) : !brief ? (
        <p className="mt-1.5 text-[11px] text-[#a5adc2]">
          {error ? "今天的简报暂时没生成出来，稍后点右上角刷新试试。" : "正在准备今天的简报…"}
        </p>
      ) : (
        <div className="mt-1.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#c2c9dc]">
              <MapPin className="h-3 w-3 shrink-0 text-[#a5adc2]" />
              <span className="truncate">
                {activeCity || "未设置城市"}
                {brief.weather
                  ? ` · ${brief.weather.description}${
                      brief.weather.tempMinC != null && brief.weather.tempMaxC != null
                        ? ` · ${brief.weather.tempMinC}~${brief.weather.tempMaxC}℃`
                        : brief.weather.tempC != null
                          ? ` · ${brief.weather.tempC}℃`
                          : ""
                    }${
                      brief.weather.precipitationProbability != null
                        ? ` · 降水 ${brief.weather.precipitationProbability}%`
                        : ""
                    }`
                  : ""}
              </span>
            </p>
            <button
              type="button"
              onClick={() => {
                setPendingCity(activeCity);
                setEditingCity((v) => !v);
              }}
              className="shrink-0 text-[10px] font-semibold text-[#B5A8F7]"
            >
              {editingCity ? "取消" : "更改城市"}
            </button>
          </div>

          {editingCity ? (
            <div className="space-y-1.5 rounded-lg bg-white/[0.04] px-2.5 py-1.5">
              <CityField
                value={pendingCity}
                onChange={setPendingCity}
                label="你常住/所在的城市"
                hint={null}
                selectClassName="!rounded-lg !px-2.5 !py-1.5 !text-xs"
              />
              <button
                type="button"
                disabled={!pendingCity || loading}
                onClick={() => {
                  onSaveCity(pendingCity);
                  setEditingCity(false);
                }}
                className="w-full rounded-lg bg-[#B5A8F7] py-1 text-[11px] font-semibold text-[#080b16] disabled:opacity-40"
              >
                保存并刷新 Today
              </button>
            </div>
          ) : null}

          {!activeCity ? (
            <div className="rounded-lg border border-[#B5A8F7]/25 px-2.5 py-1.5">
              <p className="text-[11px] text-[#F5F7FF]">
                还没选择城市。选好城市才能看当地天气和新闻。
              </p>
              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingCity(activeCity);
                    setEditingCity(true);
                  }}
                  className="rounded-full bg-[#B5A8F7] px-2.5 py-0.5 text-[10px] font-semibold text-[#080b16]"
                >
                  选择城市
                </button>
                <button
                  type="button"
                  disabled={locationLoading}
                  onClick={onGrantLocation}
                  className="rounded-full bg-[#B5A8F7]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#B5A8F7] disabled:opacity-40"
                >
                  {locationLoading ? "定位中…" : "授权定位"}
                </button>
              </div>
            </div>
          ) : null}

          {brief.summary ? (
            <p
              className={`whitespace-pre-wrap text-[11px] leading-snug text-[#F5F7FF] ${
                detailsOpen ? "" : "line-clamp-2"
              }`}
            >
              {brief.summary}
            </p>
          ) : null}

          {activeFocus?.title ? (
            <div className="flex items-center gap-1.5 rounded-lg bg-[#B5A8F7]/10 px-2 py-1">
              <Target className="h-3 w-3 shrink-0 text-[#B5A8F7]" />
              <p className="min-w-0 truncate text-[11px] text-[#F5F7FF]">
                <span className="text-[#B5A8F7]">Focus · </span>
                {activeFocus.title}
              </p>
            </div>
          ) : null}

          <div className="space-y-1">
            {brief.suggestions.map((s) => (
              <div key={s.category} className="rounded-lg bg-white/[0.04] px-2 py-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${CATEGORY_STYLE[s.category] ?? CATEGORY_STYLE.其他}`}
                    >
                      {s.category}
                    </span>
                    <span className="truncate text-[11px] font-medium text-[#F5F7FF]">{s.title}</span>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      onChat(`想聊聊今天的${s.category}建议：${s.title}——${s.body}`)
                    }
                    className="shrink-0 text-[10px] font-semibold text-[#B5A8F7] disabled:opacity-40"
                  >
                    聊聊
                  </button>
                </div>
                {detailsOpen && s.body ? (
                  <p className="mt-0.5 text-[10px] leading-snug text-[#a5adc2]">{s.body}</p>
                ) : null}
              </div>
            ))}
          </div>

          {brief.task ? (
            <div className="rounded-lg border border-[#B5A8F7]/20 px-2 py-1">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-[11px] text-[#F5F7FF]">
                  <span className="font-semibold text-[#B5A8F7]">今天 · </span>
                  {brief.task.title}
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onChat(`今天就先做这件小事：${brief.task?.title}。帮我想想第一步怎么开始？`)}
                  className="shrink-0 text-[10px] font-semibold text-[#B5A8F7] disabled:opacity-40"
                >
                  开始
                </button>
              </div>
              {detailsOpen && brief.task.reason ? (
                <p className="mt-0.5 text-[10px] leading-snug text-[#a5adc2]">{brief.task.reason}</p>
              ) : null}
            </div>
          ) : null}

          {hasSecondary ? (
            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              className="text-[10px] font-semibold text-[#B5A8F7]"
              aria-expanded={detailsOpen}
            >
              {detailsOpen ? "收起详情" : "详情：建议说明、新闻和最近消息"}
            </button>
          ) : null}

          {detailsOpen && brief.recentSignals.length > 0 ? (
            <div>
              <p className="text-[10px] text-[#a5adc2]">结合你最近的消息</p>
              <div className="mt-0.5 space-y-0.5">
                {brief.recentSignals.slice(0, 3).map((sig, i) => (
                  <p key={i} className="truncate text-[10px] text-[#7c859c]">
                    · {sig}
                  </p>
                ))}
              </div>
            </div>
          ) : null}

          {detailsOpen && brief.news.length > 0 ? (
            <div>
              <p className="text-[10px] text-[#a5adc2]">
                本地新闻
                {brief.preferenceKeywords?.length
                  ? ` · 按你的喜好（${brief.preferenceKeywords.slice(0, 3).join("、")}）优先`
                  : ""}
              </p>
              <div className="mt-0.5 space-y-0.5">
                {brief.news.slice(0, 3).map((n, i) => (
                  <p key={i} className="text-[10px] leading-snug text-[#c2c9dc]">
                    {n.matchedPreference ? (
                      <span className="mr-1 rounded bg-[#B5A8F7]/20 px-1 py-0.5 text-[9px] text-[#B5A8F7]">
                        喜好
                      </span>
                    ) : null}
                    {n.link ? (
                      <a
                        href={n.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-white/20 underline-offset-2 hover:text-[#B5A8F7]"
                      >
                        {n.title}
                      </a>
                    ) : (
                      n.title
                    )}
                    {n.source ? <span className="text-[#7c859c]"> · {n.source}</span> : null}
                  </p>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
