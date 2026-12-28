import { t } from "./language";
export const templates = {
  customer: [
    "客戶編號",
    "中文名稱",
    "英文名稱",
    "類型(政府/私人)",
    "等級(普通/VIP/重要)",
    "聯繫人",
    "電話",
    "郵箱",
    "區域",
    "地址",
    "Peachtree ID",
  ],
  workorder: [
    "工單編號",
    "客戶編號",
    "工單類型",
    "區域",
    "地址",
    "負責人",
    "創建日期",
    "預約日期",
    "描述",
    "狀態",
  ],
  quotation: [
    "報價單號",
    "客戶編號",
    "客戶名稱",
    "報價金額",
    "類別(M/P/M+P)",
    "創建日期",
    "截止日期",
    "來源",
    "負責人",
    "狀態",
  ],
  invoice: [
    "發票編號",
    "報價單號",
    "客戶名稱",
    "金額",
    "開票日期",
    "到期日",
    "狀態",
  ],
  payment: [
    "收據編號",
    "發票編號",
    "客戶名稱",
    "金額",
    "收款日期",
    "收款方式",
    "備註",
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
async function excel(bytes: Uint8Array, width: number) {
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
    const row = Array<string>(width).fill("");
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
      if (!/^[A-K]\d+$/.test(ref)) {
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
  if (!/\.(csv|xlsx|xls)$/i.test(file.name))
    throw Error(t("仅支持 CSV / XLS / XLSX", "僅支援 CSV / XLS / XLSX"));
  const bytes = new Uint8Array(await file.arrayBuffer());
  const width = templates[type].length;
  const rows = /\.xls$/i.test(file.name)
    ? await legacy(bytes)
    : /\.xlsx$/i.test(file.name)
      ? await excel(bytes, width)
      : parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  while (rows.length && rows.at(-1)!.every((v) => !v.trim())) rows.pop();
  const header = rows.shift();
  if (!header) throw Error(t("空文件", "空檔案"));
  if (!rows.length) throw Error(t("空文件，缺少数据行", "空檔案，缺少資料列"));
  if (rows.length > 2000)
    throw Error(t("每批最多 2000 行", "每批最多 2000 行"));
  return { type, header, rows };
}
async function legacy(bytes: Uint8Array) {
  const x = await import("@e965/xlsx");
  const book = x.read(bytes, {
    type: "array",
    sheetRows: 2002,
    sheets: 0,
    dateNF: "yyyy-mm-dd",
  });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet || Object.values(sheet).some((c) => c?.f))
    throw Error(t("请粘贴为值", "請貼上為值", "Paste values only"));
  return x.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
}
