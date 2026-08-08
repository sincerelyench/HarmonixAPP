"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

interface SupabaseConfig {
  url: string;
  anonKey: string;
}

interface SupabaseConfigContextType {
  config: SupabaseConfig | null;
  isLoading: boolean;
  error: string | null;
}

const SupabaseConfigContext = createContext<SupabaseConfigContextType>({
  config: null,
  isLoading: true,
  error: null,
});

export const SUPABASE_CONFIG_READY_EVENT = "supabase-config-ready";

export function useSupabaseConfig() {
  return useContext(SupabaseConfigContext);
}

interface SupabaseConfigProviderProps {
  children: ReactNode;
}

export function SupabaseConfigProvider({ children }: SupabaseConfigProviderProps) {
  const [config, setConfig] = useState<SupabaseConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/supabase-config")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.url && data.anonKey) {
          setConfig(data);
          (window as unknown as { __SUPABASE_CONFIG__: SupabaseConfig }).__SUPABASE_CONFIG__ = data;
          window.dispatchEvent(new CustomEvent(SUPABASE_CONFIG_READY_EVENT, { detail: data }));
        } else {
          throw new Error("Invalid config response");
        }
      })
      .catch((err) => {
        setError(err.message);
        console.error("Failed to load Supabase config:", err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  // 配置加载完成前不渲染子组件，避免 AuthProvider 提前初始化
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E0B1A]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#F5C9A8] border-t-transparent" />
      </div>
    );
  }

  return (
    <SupabaseConfigContext.Provider value={{ config, isLoading, error }}>
      {children}
    </SupabaseConfigContext.Provider>
  );
}
