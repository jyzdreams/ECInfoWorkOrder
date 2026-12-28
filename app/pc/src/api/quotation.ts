import { api } from "../../../shared/api";
import type { Quote, Detail, Attachment } from "../types/quotation";
export const list = (filter: Record<string, string>) =>
  api<Quote[]>("quotations?" + new URLSearchParams(filter));
export const detail = (id: number) => api<Detail>("quotations/" + id);
export const save = (path: string, body: unknown, key?: string) =>
  api<Quote & { reused?: boolean }>("quotations" + path, "POST", body, key);
export async function upload(file: File): Promise<Attachment> {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch("/api/v1/files/upload", {
    method: "POST",
    headers: { "X-EC-Request": "1" },
    body,
  });
  if (response.status === 401) window.dispatchEvent(new Event("signed-out"));
  if (!response.ok) throw { code: "INVALID_FILE" };
  return (await response.json()).data;
}
export const options = (q: string) =>
  api<
    {
      id: number;
      name: string;
      contractNo: string;
      region?: string;
      customerType?: string;
    }[]
  >("quotations/contracts?q=" + encodeURIComponent(q));
