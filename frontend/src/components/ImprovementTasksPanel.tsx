import { useState } from "react";
import { useToastStore } from "../store/toast";
import {
  updateImprovementTask,
  type ImprovementProgress,
  type ImprovementTask,
} from "../api/improvement";

type Props = {
  sessionId: string | null;
  phase: string;
  tasks: ImprovementTask[];
  progress?: ImprovementProgress | null;
  onUpdated: (tasks: ImprovementTask[], progress: ImprovementProgress) => void;
};

export function ImprovementTasksPanel({
  sessionId,
  phase,
  tasks,
  progress,
  onUpdated,
}: Props) {
  const pushToast = useToastStore((s) => s.push);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (phase !== "coaching" || tasks.length === 0) return null;

  const done = progress?.done ?? tasks.filter((t) => t.status === "done").length;
  const total = progress?.total ?? tasks.length;

  const toggle = async (task: ImprovementTask) => {
    if (!sessionId || busyId) return;
    const next = task.status === "done" ? "pending" : "done";
    setBusyId(task.id);
    try {
      const res = await updateImprovementTask(task.id, sessionId, { status: next });
      onUpdated(res.tasks, res.progress);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "更新任务失败");
    } finally {
      setBusyId(null);
    }
  };

  const sendFeedback = async (task: ImprovementTask) => {
    if (!sessionId || busyId) return;
    const feedback = window.prompt("简单反馈一下完成感受（可选）", task.feedback || "");
    if (feedback == null) return;
    setBusyId(task.id);
    try {
      const res = await updateImprovementTask(task.id, sessionId, {
        status: task.status === "done" ? "done" : "done",
        feedback: feedback.trim(),
      });
      onUpdated(res.tasks, res.progress);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "反馈提交失败");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-bold text-slate-700">练习任务</p>
        <p className="text-[11px] text-slate-400">
          进度 {done}/{total}
        </p>
      </div>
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
                onClick={() => void toggle(task)}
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
                {task.feedback ? (
                  <p className="text-[11px] text-[#8B3A3A] mt-0.5">反馈：{task.feedback}</p>
                ) : null}
                <button
                  type="button"
                  className="text-[10px] font-semibold text-slate-400 mt-1"
                  onClick={() => void sendFeedback(task)}
                >
                  写反馈
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
