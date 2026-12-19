import type { Rarity } from "../types/poe2";

export function fmtDps(value: number): string {
  if (!Number.isFinite(value)) return "0.0";
  const fixed = value.toFixed(1);
  if (Math.abs(value) < 1000) return fixed;
  const [intPart, fracPart] = fixed.split(".");
  return `${intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}.${fracPart}`;
}

export function fmtNum(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "0";
  return value.toFixed(decimals);
}

export function fmtSignedDps(value: number): string {
  const sign = value > 0.05 ? "+" : "";
  return `${sign}${fmtDps(value)}`;
}

export function fmtSignedPct(value: number): string {
  const sign = value > 0.05 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function rarityColor(rarity: Rarity): string {
  switch (rarity) {
    case "normal":
      return "var(--rarity-normal)";
    case "magic":
      return "var(--rarity-magic)";
    case "rare":
      return "var(--rarity-rare)";
    case "unique":
      return "var(--rarity-unique)";
    default:
      return "var(--rarity-unknown)";
  }
}

export function rarityLabel(rarity: Rarity): string {
  switch (rarity) {
    case "normal":
      return "Обычный";
    case "magic":
      return "Волшебный";
    case "rare":
      return "Редкий";
    case "unique":
      return "Уникальный";
    default:
      return "Неизвестно";
  }
}

export function fmtRange(min: number, max: number): string {
  const a = Math.round(min);
  const b = Math.round(max);
  return `${a}–${b}`;
}

export function deltaClass(value: number, threshold = 0.05): "up" | "down" | "flat" {
  if (value > threshold) return "up";
  if (value < -threshold) return "down";
  return "flat";
}
