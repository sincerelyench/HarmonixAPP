"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PrivacyBadge } from "@/components/privacy-badge";
import { CityField } from "@/components/city-field";
import { normalizeCityName } from "@/lib/city";
import type { UserProfile } from "@/hooks/use-onboarding-state";

interface BasicInfoStepProps {
  initial?: UserProfile | null;
  onBack: () => void;
  onNext: (profile: UserProfile) => Promise<void> | void;
}

const GENDERS: { value: UserProfile["gender"]; label: string }[] = [
  { value: "female", label: "女" },
  { value: "male", label: "男" },
  { value: "other", label: "其他" },
];

export function BasicInfoStep({ initial, onBack, onNext }: BasicInfoStepProps) {
  const [nickname, setNickname] = useState(initial?.nickname ?? "");
  const [age, setAge] = useState<number | "">(initial?.age ?? "");
  const [gender, setGender] = useState<UserProfile["gender"] | "">(
    initial?.gender ?? ""
  );
  const [city, setCity] = useState(initial?.city ?? "");
  const [saving, setSaving] = useState(false);

  const cityName = normalizeCityName(city);
  const valid =
    nickname.trim().length > 0 &&
    typeof age === "number" &&
    age >= 18 &&
    age <= 99 &&
    gender !== "" &&
    !!cityName;

  const handleSubmit = async () => {
    if (!valid || saving || !cityName) return;
    setSaving(true);
    try {
      await onNext({
        nickname: nickname.trim(),
        age: age as number,
        gender: gender as UserProfile["gender"],
        city: cityName,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="hp-fade-in flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-8 pb-4 hp-scroll-touch hp-no-scrollbar">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="-ml-2 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            aria-label="返回"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            第一步
          </p>
        </div>
        <h2 className="mt-4 font-serif text-2xl leading-tight text-foreground">
          让我先认识一下你
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">
          昵称用来称呼你。常住城市会写进账号，合拍时同城排在最前。
        </p>

        <div className="mt-8 flex flex-col gap-7">
          <Field
            label="你想被怎么称呼"
            hint="昵称即可，不需要真名"
          >
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value.slice(0, 20))}
              placeholder="比如：晨光、晚晚、Yuki…"
              className="hp-glass w-full rounded-2xl border border-border bg-transparent px-4 py-3.5 text-base text-foreground outline-none transition-colors focus:border-primary/60"
              maxLength={20}
            />
          </Field>

          <Field label="年龄">
            <div className="relative">
              <input
                type="number"
                value={age}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "") {
                    setAge("");
                    return;
                  }
                  const n = Number(v);
                  if (Number.isFinite(n)) setAge(n);
                }}
                placeholder="25"
                min={18}
                max={99}
                className="hp-glass w-full rounded-2xl border border-border bg-transparent px-4 py-3.5 pr-16 text-base text-foreground outline-none transition-colors focus:border-primary/60"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                岁
              </span>
            </div>
          </Field>

          <Field label="常住城市" hint="必填，按你现在长期住的地方">
            <CityField
              value={city}
              onChange={setCity}
              showLabel={false}
              hint={null}
              selectClassName="hp-glass rounded-2xl border-border bg-transparent text-base text-foreground focus:border-primary/60"
            />
          </Field>

          <Field label="性别">
            <div className="grid grid-cols-3 gap-2.5">
              {GENDERS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setGender(g.value)}
                  className={cn(
                    "hp-glass flex h-12 items-center justify-center rounded-2xl border text-sm transition-all",
                    gender === g.value
                      ? "border-primary/60 bg-primary/10 text-foreground shadow-[0_0_20px_rgba(245,201,168,0.2)]"
                      : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </div>

      <div
        className="shrink-0 border-t border-white/5 bg-[#0E0B1A]/95 px-6 pt-3 backdrop-blur-sm"
        style={{
          paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <button
          type="button"
          disabled={!valid || saving}
          onClick={handleSubmit}
          className={cn(
            "group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full font-medium transition-all",
            valid
              ? "bg-primary text-primary-foreground shadow-[0_4px_24px_rgba(245,201,168,0.25)] hover:shadow-[0_8px_32px_rgba(245,201,168,0.4)]"
              : "bg-muted text-muted-foreground"
          )}
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              正在保存
            </>
          ) : (
            <>
              下一步：与助手聊聊
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
        <div className="mt-2.5 flex justify-center">
          <PrivacyBadge variant="inline" />
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <label className="text-sm font-medium text-foreground/90">{label}</label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
