import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
  message: string;
};

export class ErrorBoundary extends Component<Props, State> {
  public constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Keep a minimal console report for local debugging.
    console.error("App crashed:", error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#ffe2d8,_#f4f7fb_45%,_#eef3f8_100%)] p-6">
          <div className="mx-auto max-w-[420px] rounded-3xl bg-white p-6 shadow-lg">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Harmonix</p>
            <h1 className="mt-2 text-lg font-semibold text-slate-900">页面出现异常</h1>
            <p className="mt-2 text-sm text-slate-600">{this.state.message || "发生了未预期的渲染错误。"}</p>
            <button
              className="mt-4 rounded-2xl bg-rose-500 px-4 py-2 text-sm font-medium text-white"
              type="button"
              onClick={() => window.location.reload()}
            >
              重新加载应用
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
