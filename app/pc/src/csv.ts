import { t } from "./language";
export const templates = {
  customers: [
    "客户名称",
    "联系人",
    "电话",
    "地址",
    "合同号",
    "政府号",
    "历史纸单号",
  ],
  stock: ["库位", "SKU", "品名", "数量", "安全库存", "供应商", "单价"],
};
function cell(value: unknown) {
  let s = String(value ?? "");
  if (typeof value === "string" && /^[\s\uFEFF]*[=+@-]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function download(name: string, rows: unknown[][]) {
  const blob = new Blob(
    [
      "\uFEFF",
      rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n",
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const link = document.createElement("a");
  link.download = name + ".csv";
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    value = "",
    quoted = false,
    closed = false;
  const invalid = () => new Error(t("CSV 引号格式错误", "CSV 引號格式錯誤"));
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === "," || ch === "\r" || ch === "\n") {
      row.push(value);
      value = "";
      closed = false;
      if (ch !== ",") {
        rows.push(row);
        row = [];
        if (ch === "\r" && text[i + 1] === "\n") i++;
      }
    } else if (closed) throw invalid();
    else if (ch === '"') {
      if (value) throw invalid();
      quoted = true;
    } else value += ch;
  }
  if (quoted) throw invalid();
  if (value || closed || row.length) rows.push([...row, value]);
  return rows;
}
async function excel(bytes: Uint8Array) {
  const { unzipSync, strFromU8 } = await import("fflate");
  let size = 0;
  const zip = unzipSync(bytes, {
    filter: (f) => {
      if (!/^xl\/(sharedStrings|worksheets\/sheet1|styles)\.xml$/.test(f.name))
        return false;
      size += f.originalSize;
      if (size > 32 * 1024 * 1024) throw Error(t("工作表过大", "工作表過大"));
      return true;
    },
  });
  const xml = (key: string) => {
    const file = zip["xl/" + key + ".xml"];
    if (!file) return;
    const doc = new DOMParser().parseFromString(
      strFromU8(file),
      "application/xml",
    );
    if (doc.querySelector("parsererror")) throw Error("Excel XML");
    return doc;
  };
  const sheet = xml("worksheets/sheet1");
  if (!sheet || sheet.querySelector("c f"))
    throw Error(
      t("请使用第一张工作表并粘贴为值", "請使用第一張工作表並貼上為值"),
    );
  const strings = Array.from(
    xml("sharedStrings")?.querySelectorAll("si") || [],
    (n) => n.textContent || "",
  );
  const styles = xml("styles");
  const formats = Array.from(
    styles?.querySelectorAll("cellXfs xf") || [],
    (x) =>
      Array.from(styles?.querySelectorAll("numFmt") || [])
        .find((n) => n.getAttribute("numFmtId") === x.getAttribute("numFmtId"))
        ?.getAttribute("formatCode"),
  );
  return Array.from(sheet.querySelectorAll("sheetData row"), (r) => {
    const row = Array<string>(7).fill("");
    for (const c of r.querySelectorAll("c")) {
      const ref = c.getAttribute("r") || "",
        type = c.getAttribute("t"),
        v = c.querySelector("v")?.textContent || "";
      const format = formats[Number(c.getAttribute("s"))];
      const value =
        type === "s"
          ? strings[Number(v)]
          : type === "inlineStr"
            ? c.textContent
            : format && /^0+$/.test(format) && v
              ? v.padStart(format.length, "0")
              : v;
      if (!/^[A-G]\d+$/.test(ref)) {
        if (value) throw Error(t("工作表列数错误", "工作表列數錯誤"));
        continue;
      }
      row[ref.charCodeAt(0) - 65] = value || "";
    }
    return row;
  });
}
export async function readImport(file: File, type: keyof typeof templates) {
  if (file.size > 10 * 1024 * 1024)
    throw Error(t("文件超过 10 MB", "檔案超過 10 MB"));
  if (!/\.(csv|xlsx)$/i.test(file.name))
    throw Error(t("仅支持 CSV 或 XLSX", "僅支援 CSV 或 XLSX"));
  const bytes = new Uint8Array(await file.arrayBuffer());
  const rows = /\.xlsx$/i.test(file.name)
    ? await excel(bytes)
    : parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  while (rows.length && rows.at(-1)!.every((v) => !v.trim())) rows.pop();
  const header = rows.shift();
  if (!header) throw Error(t("空文件", "空檔案"));
  if (header.length !== 7 || templates[type].some((x, i) => header[i] !== x))
    throw Error(t("表头错误，请使用标准模板", "表頭錯誤，請使用標準範本"));
  if (!rows.length) throw Error(t("空文件，缺少数据行", "空檔案，缺少資料列"));
  if (rows.length > 2000)
    throw Error(t("每批最多 2000 行", "每批最多 2000 行"));
  return { type, header, rows };
}
