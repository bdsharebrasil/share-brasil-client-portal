import { useSyncExternalStore } from "react";

export const TIME_ZONE = "America/Sao_Paulo";
let anchor: { epoch: number; monotonic: number } | undefined;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let revision = 0;
export function syncServerClock(value: string | null) {
  if (!value) return;
  const epoch = Number(value);
  if (!Number.isFinite(epoch) || epoch <= 0) return;
  anchor = { epoch, monotonic: performance.now() };
  revision++;
  listeners.forEach((fn) => fn());
}
export function agora(): Date {
  return new Date(anchor ? anchor.epoch + performance.now() - anchor.monotonic : Date.now());
}
export function hojeBrasilia(date = agora()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function adicionarDias(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export function usePortalClock() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      timer ??= setInterval(() => {
        revision++;
        listeners.forEach((cb) => cb());
      }, 30_000);
      return () => {
        listeners.delete(fn);
        if (!listeners.size && timer) {
          clearInterval(timer);
          timer = undefined;
        }
      };
    },
    () => revision,
    () => 0,
  );
}
