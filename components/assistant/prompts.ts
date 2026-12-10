"use client";

import { useCallback, useEffect, useState } from "react";

/** Ready prompts: what people ask, across the governorates and categories Saknly lists. */
export const PROMPTS = [
  "سكن طالبات قريب من جامعة المنصورة",
  "شقة بإطلالة على البحر في الإسكندرية",
  "فيلا بحديقة في الشيخ زايد",
  "شقق للإيجار في شبين الكوم أقل من 5000 جنيه",
  "كام متوسط سعر الشقق للبيع في التجمع الخامس؟",
  "محل للإيجار على شارع تجاري",
  "غرفة خاصة لطالب قريبة من جامعة طنطا",
  "شقة 3 غرف للبيع بالتقسيط",
  "استوديو مفروش في مدينة نصر",
  "دوبلكس للإيجار مناسب لعائلة",
  "شقة هادية قريبة من المترو",
  "سكن طلاب قريب من جامعة القاهرة",
  "عقارات للبيع أقل من 2 مليون جنيه",
  "شقة على النيل في المنصورة",
  "إيه أرخص منطقة للإيجار في الجيزة؟",
  "عايز أعرض شقتي للإيجار، أبدأ إزاي؟",
  "شقة للبيع في طنطا قريبة من محطة القطار",
  "فيلا بحمام سباحة",
] as const;

const pick = (count: number, avoid: readonly string[] = []): string[] => {
  const pool = PROMPTS.filter((p) => !avoid.includes(p));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
};

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * `count` prompts that change every `intervalMs` while not paused (hover, focus, reduced motion), never
 * repeating the set on screen. The first render is the same on server and client; shuffling starts after mount.
 */
export function useRotatingPrompts(count: number, intervalMs: number, paused = false) {
  const [prompts, setPrompts] = useState<string[]>(() => PROMPTS.slice(0, count));

  const shuffle = useCallback(() => setPrompts((current) => pick(count, current)), [count]);

  useEffect(() => {
    setPrompts(pick(count));
  }, [count]);

  useEffect(() => {
    if (paused || prefersReducedMotion()) return;
    const timer = window.setInterval(shuffle, intervalMs);
    return () => window.clearInterval(timer);
  }, [paused, intervalMs, shuffle]);

  return { prompts, shuffle };
}
