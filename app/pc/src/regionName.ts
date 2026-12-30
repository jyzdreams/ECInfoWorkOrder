import { t } from "./language";

const legacyRegions: Record<string, [string, string, string]> = {
  HK: ["港岛", "港島", "Hong Kong Island"],
  KLN: ["九龙", "九龍", "Kowloon"],
  NT: ["新界", "新界", "New Territories"],
};

const aliases: Record<string, string[]> = {
  HK: ["HK", "港岛", "港島"],
  KLN: ["KLN", "九龙", "九龍"],
  NT: ["NT", "新界"],
};

export function regionLabel(value?: string) {
  const raw = value?.trim();
  if (!raw || raw === "—") return "—";
  const upper = raw.toLocaleUpperCase();
  const code = Object.keys(aliases).find((item) =>
    aliases[item].some((alias) => alias.toLocaleUpperCase() === upper),
  );
  if (code) return t(...legacyRegions[code]);
  if (/^[1-8]區$/.test(raw))
    return t(raw.replace("區", "区"), raw, "Area " + raw[0]);
  return raw;
}
