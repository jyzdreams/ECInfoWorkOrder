import { api } from "../../../shared/api";
import type { Supervisor, CallRow } from "../types";
export const directory = (q: string) =>
  api<Supervisor[]>("supervisors?q=" + encodeURIComponent(q));
export const listCalls = (filters: Record<string, string>) =>
  api<CallRow[]>("calls?" + new URLSearchParams(filters));
export const register = (
  body: {
    [key: string]: unknown;
    contractId: number;
    description: string;
    priority: string;
  },
  key: string,
) => api<number>("calls", "POST", body, key);
export const routeCall = (
  id: number,
  body: { routeType: string; closeResult?: string; supervisorId?: number },
  key: string,
) => api<CallRow>("calls/" + id + "/route", "POST", body, key);
