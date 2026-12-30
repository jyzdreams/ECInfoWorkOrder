import { t } from "../shared/preferences";

export type RegionOption = {
  itemCode: string;
  nameCn?: string;
  nameHk?: string;
  nameEn?: string;
};

const englishRegionNames: Record<string, string> = {
  HK: "Hong Kong Island",
  KLN: "Kowloon",
  NT: "New Territories",
  "7A": "7A district",
  MTR: "MTR",
  EMSD: "EMSD",
  ASD: "ASD",
  SW: "Software Team",
  EV: "EV Charge",
  HTCL: "Maintenance-HTCL",
  P1S: "Project 1 (P1S)",
  P1M: "Project 1 MTR",
  P1SM: "Project 1 (Sam)",
  P1J: "Project 1 (Johnny)",
  P1R: "Project 1 (Roy)",
  P1E: "Project 1 (Eric)",
  P2J: "Project 2 (Joe)",
  P11541: "Project 1-1541",
  P11962: "Project 1-1962EM20T",
  P11105: "Project 1-1105",
  P12489: "Project 1-2489",
  P12458: "Project 1-2458",
  PM: "Project/Maintenance",
};

const legacyRegionNames: Record<string, [string, string, string]> = {
  HK: ["港岛", "港島", "Hong Kong Island"],
  KLN: ["九龙", "九龍", "Kowloon"],
  NT: ["新界", "新界", "New Territories"],
};

const hasChinese = /[\u3400-\u9fff]/;

export function regionName(code: string | undefined, options: RegionOption[]) {
  if (!code) return "—";
  const raw = String(code).trim();
  const upper = raw.toUpperCase();
  const number = raw.match(/^(?:AREA)?0*(\d+)(?:區|区)?$/i)?.[1];
  const item = options.find(
    (region) =>
      region.itemCode.toUpperCase() === upper ||
      region.nameCn?.toUpperCase() === upper ||
      region.nameHk?.toUpperCase() === upper ||
      (!!number && region.itemCode.toUpperCase() === `AREA${Number(number)}`),
  );

  if (item) {
    const itemCode = item.itemCode.trim().toUpperCase();
    const english =
      (number ? `${number} district` : undefined) ||
      item.nameEn?.trim() ||
      englishRegionNames[itemCode] ||
      (item.nameCn && !hasChinese.test(item.nameCn) ? item.nameCn : item.itemCode);
    return t(
      item.nameCn || item.itemCode,
      item.nameHk || item.nameCn || item.itemCode,
      english,
    );
  }
  if (number) return t(`${number}区`, `${number}區`, `${number} district`);

  const legacy = legacyRegionNames[upper];
  if (legacy) return t(...legacy);
  return englishRegionNames[upper] || raw;
}
