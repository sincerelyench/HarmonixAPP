import { useState } from "react";
import { useToastStore } from "../store/toast";
import {
  updateImprovementTask,
  type ImprovementProgress,
  type ImprovementTask,
  type ImprovementTaskStatus,
} from "../api/improvement";

type Props = {
  sessionId: string | null;
  phase: string;
  tasks: ImprovementTask[];
  todayTasks?: ImprovementTask[];
  dayIndex?: number;
  dailyBrief?: string | null;
  progress?: ImprovementProgress | null;
  onUpdated: (
    tasks: ImprovementTask[],
    progress: ImprovementProgress,
    extras?: {
      today_tasks?: ImprovementTask[];
      day_index?: number;
      daily_brief?: string | null;
    },
  ) => void;
};

function statusLabel(status: string): string {
  if (status === "done") return "已完成";
  if (status === "partial") return "部分完成";
  if (status === "blocked") return "卡住了";
  return "待完成";
}

export function ImprovementTasksPanel({
  sessionId,
  phase,
  tasks,
  todayTasks = [],
  dayIndex = 0,
  dailyBrief,
  progress,
  onUpdated,
}: Props) {
  const pushToast = useToastStore((s) => s.push);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tasksCollapsed, setTasksCollapsed] = useState(true);

  if (phase !== "coaching" || tasks.length === 0) return null;

  const done = progress?.done ?? tasks.filter((t) => t.status === "done").length;
  const total = progress?.total ?? tasks.length;

  const applyUpdate = async (
    task: ImprovementTask,
    status: ImprovementTaskStatus,
    withNotes: boolean,
  ) => {
    if (!sessionId || busyId) return;
    let feedback: string | undefined;
    if (withNotes) {
      const raw = window.prompt("简单反馈一下进展（可选）", task.feedback || "");
      if (raw == null) return;
      feedback = raw.trim() || undefined;
    }
    setBusyId(task.id);
    try {
      const res = await updateImprovementTask(task.id, sessionId, { status, feedback });
      onUpdated(res.tasks, res.progress, {
        today_tasks: res.today_tasks,
        day_index: res.day_index,
        daily_brief: res.daily_brief,
      });
      pushToast("success", "进展已记录");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "更新任务失败");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-3 border-t border-slate-100 pt-3 space-y-3">
      {dayIndex > 0 ? (
        <p className="text-[11px] text-slate-400">提升计划第 {dayIndex} 天</p>
      ) : null}
      {dailyBrief ? (
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-xs font-bold text-slate-700 mb-1">今日教练提醒</p>
          <p className="text-[11px] text-slate-500 whitespace-pre-wrap leading-relaxed">{dailyBrief}</p>
        </div>
      ) : null}

      {todayTasks.length > 0 ? (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-slate-700">今日任务</p>
            <button
              type="button"
              className="text-[11px] font-semibold text-[#8B3A3A]"
              onClick={() => setTasksCollapsed((v) => !v)}
            >
              {tasksCollapsed ? "展开" : "收起"}
            </button>
          </div>
          <p className="text-[11px] text-slate-400 mb-2">
            进度 {done}/{total}
          </p>
          {tasksCollapsed ? null : (
          <ul className="space-y-2">
            {todayTasks.map((task) => (
              <li key={task.id} className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-xs font-semibold text-slate-700">{task.title}</p>
                {task.detail ? (
                  <p className="text-[11px] text-slate-400 mt-0.5">{task.detail}</p>
                ) : null}
                <p className="text-[10px] font-semibold text-[#8B3A3A] mt-1">
                  {statusLabel(task.status)}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {(
                    [
                      ["done", "已完成"],
                      ["partial", "部分完成"],
                      ["blocked", "卡住了"],
                    ] as const
                  ).map(([status, label]) => (
                    <button
                      key={status}
                      type="button"
                      disabled={busyId === task.id}
                      onClick={() => void applyUpdate(task, status, true)}
                      className="text-[10px] font-semibold px-2 py-1 rounded-full border"
                      style={
                        task.status === status
                          ? { background: "#8B3A3A", borderColor: "#8B3A3A", color: "white" }
                          : { borderColor: "#e7c9c2", color: "#8B3A3A" }
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          )}
        </div>
      ) : null}

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-bold text-slate-700">全部练习任务</p>
          <button
            type="button"
            className="text-[11px] font-semibold text-[#8B3A3A]"
            onClick={() => setTasksCollapsed((v) => !v)}
          >
            {tasksCollapsed ? "展开" : "收起"}
          </button>
        </div>
        <p className="text-[11px] text-slate-400 mb-2">
          进度 {done}/{total}
        </p>
        {tasksCollapsed ? null : (
        <ul className="space-y-2">
          {tasks.map((task) => {
            const doneItem = task.status === "done";
            return (
              <li
                key={task.id}
                className="rounded-xl bg-slate-50 px-3 py-2 flex items-start gap-2"
              >
                <button
                  type="button"
                  disabled={busyId === task.id}
                  onClick={() =>
                    void applyUpdate(task, doneItem ? "pending" : "done", false)
                  }
                  className="mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 text-[11px]"
                  style={
                    doneItem
                      ? { background: "#8B3A3A", borderColor: "#8B3A3A", color: "white" }
                      : { borderColor: "#cbd5e1", color: "transparent" }
                  }
                  aria-label={doneItem ? "标记未完成" : "标记完成"}
                >
                  ✓
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-semibold ${doneItem ? "text-slate-400 line-through" : "text-slate-700"}`}
                  >
                    {task.title}
                  </p>
                  {task.detail ? (
                    <p className="text-[11px] text-slate-400 mt-0.5">{task.detail}</p>
                  ) : null}
                  <p className="text-[10px] text-slate-400 mt-0.5">{statusLabel(task.status)}</p>
                  {task.feedback ? (
                    <p className="text-[11px] text-[#8B3A3A] mt-0.5">反馈：{task.feedback}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        )}
      </div>
    </div>
  );
}
