"use client";

import { CITY_OPTIONS, CITY_OTHER } from "@/lib/city";

export function CityField({
  city,
  customCity,
  onCity,
  onCustomCity,
}: {
  city: string;
  customCity: string;
  onCity: (value: string) => void;
  onCustomCity: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-2 block text-xs text-[#9C95A8]">常住城市</label>
      <select
        value={city}
        onChange={(event) => onCity(event.target.value)}
        className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm text-[#F2EDE5] outline-none focus:border-[#F5C9A8]/40"
      >
        <option value="" className="bg-[#1A1430]">请选择城市</option>
        {CITY_OPTIONS.map((option) => (
          <option key={option} value={option} className="bg-[#1A1430]">{option}</option>
        ))}
        <option value={CITY_OTHER} className="bg-[#1A1430]">其他</option>
      </select>
      {city === CITY_OTHER && (
        <input
          value={customCity}
          onChange={(event) => onCustomCity(event.target.value)}
          placeholder="填写你的常住城市"
          maxLength={20}
          className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm text-[#F2EDE5] placeholder-[#9C95A8]/50 outline-none focus:border-[#F5C9A8]/40"
        />
      )}
      <p className="mt-2 text-xs text-[#9C95A8]">同城会排在合拍列表前面。这里只记录城市，不由对话打分。</p>
    </div>
  );
}

export function selectedCityName(city: string, customCity: string): string {
  if (city === CITY_OTHER) return customCity.trim();
  return city.trim();
}
