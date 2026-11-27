"use client";

import { useEffect, useState } from "react";
import {
  citiesForProvince,
  normalizeCityName,
  provinceForCity,
  provinceNames,
} from "@/lib/city";
import { cn } from "@/lib/utils";

const SELECT_BASE =
  "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm text-[#F2EDE5] outline-none focus:border-[#F5C9A8]/40";

/**
 * Single 常住城市 control: province → city cascade under one label.
 * Value / onChange are the city name only (stored in profile.city).
 */
export function CityField({
  value,
  onChange,
  label = "常住城市",
  hint = "同城会排在合拍列表前面。这里只记录城市，不由对话打分。",
  showLabel = true,
  selectClassName,
}: {
  value: string;
  onChange: (city: string) => void;
  label?: string;
  hint?: string | null;
  showLabel?: boolean;
  selectClassName?: string;
}) {
  const provinces = provinceNames();
  const [province, setProvince] = useState(() => provinceForCity(value));

  useEffect(() => {
    const next = provinceForCity(value);
    if (next) setProvince(next);
  }, [value]);

  const cities = province ? citiesForProvince(province) : [];
  const selectedCity = normalizeCityName(value) ?? "";

  return (
    <div>
      {showLabel && (
        <label className="mb-2 block text-xs text-[#9C95A8]">{label}</label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <select
          value={province}
          aria-label="省份"
          onChange={(event) => {
            const nextProvince = event.target.value;
            setProvince(nextProvince);
            const nextCities = citiesForProvince(nextProvince);
            // 直辖市等只有一个市时直接选中，避免多一步空选。
            if (nextCities.length === 1) {
              onChange(nextCities[0]);
            } else {
              onChange("");
            }
          }}
          className={cn(SELECT_BASE, selectClassName)}
        >
          <option value="" className="bg-[#1A1430]">
            请选择省
          </option>
          {provinces.map((name) => (
            <option key={name} value={name} className="bg-[#1A1430]">
              {name}
            </option>
          ))}
        </select>
        <select
          value={selectedCity}
          aria-label="城市"
          disabled={!province}
          onChange={(event) => onChange(event.target.value)}
          className={cn(SELECT_BASE, "disabled:opacity-50", selectClassName)}
        >
          <option value="" className="bg-[#1A1430]">
            {province ? "请选择市" : "先选省"}
          </option>
          {cities.map((name) => (
            <option key={name} value={name} className="bg-[#1A1430]">
              {name}
            </option>
          ))}
        </select>
      </div>
      {hint ? <p className="mt-2 text-xs text-[#9C95A8]">{hint}</p> : null}
    </div>
  );
}

/** @deprecated Use normalizeCityName(value) — cascade stores city only. */
export function selectedCityName(city: string, _customCity?: string): string {
  return normalizeCityName(city) ?? city.trim();
}
