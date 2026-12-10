export const CALENDAR_COLORS = [
  { name: "Sage", value: "#718A76" },
  { name: "Slate blue", value: "#70869A" },
  { name: "Warm sand", value: "#B08A62" },
  { name: "Dusty rose", value: "#A46E6E" },
  { name: "Mauve", value: "#867891" },
  { name: "Teal", value: "#63898A" },
  { name: "Terracotta", value: "#B67B61" },
  { name: "Olive", value: "#87966F" },
] as const;

export const DEFAULT_CALENDAR_COLOR = CALENDAR_COLORS[0].value;

export function getCalendarColorName(color?: string | null): string {
  if (!color) return "Sage";
  const normalized = color.trim().toLowerCase();
  const match = CALENDAR_COLORS.find(({ value }) => value.toLowerCase() === normalized);
  return match?.name ?? `Custom (${color})`;
}
