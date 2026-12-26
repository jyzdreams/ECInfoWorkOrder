import { api } from "../../../shared/api";
import type { Option, Tender, TenderDetail } from "../types/tender";
export const list = (q: string, status: string, before?: number) =>
  api<Tender[]>(
    "tenders?" +
      new URLSearchParams({
        q,
        status,
        ...(before ? { before: String(before) } : {}),
      }),
  );
export const detail = (id: number) => api<TenderDetail>("tenders/" + id);
export const options = (q: string, customer?: number) =>
  api<Option[]>(
    "tenders/options?q=" +
      encodeURIComponent(q) +
      (customer ? "&customer=" + customer : ""),
  );
export const save = (id: number | undefined, action: string, body?: unknown) =>
  api<{ mrNo?: string; reused?: boolean; quoteNo?: string }>(
    "tenders" + (id ? "/" + id : "") + (action ? "/" + action : ""),
    id && !action ? "PUT" : "POST",
    body,
    action === "mr" ? crypto.randomUUID() : undefined,
  );
