import { api } from "../../../shared/api";
import type { Customer, DeleteTarget } from "../types";
export const listCustomers = () => api<Customer[]>("customers");
export const saveCustomer = (c: Customer) =>
  c.id
    ? api("customers/" + c.id, "PUT", c).then(() => c.id)
    : api<number | { id: number; contract_no: string }>(
        "customers",
        "POST",
        c,
      ).then((x) => (typeof x === "number" ? x : x.id));
export const addContract = (
  customer_id: number,
  fields: {
    contract_no: string;
    eca_code: string;
    legacy_no: string;
    contact_id?: number | null;
    use_default_contact?: boolean;
    new_contact?: {
      name: string;
      phone?: string;
      whatsapp?: string;
      email?: string;
      position?: string;
      notes?: string;
    };
  },
) => api("contracts", "POST", { customer_id, ...fields });
export const removeRecord = ({ table, id }: DeleteTarget) =>
  api(table + "/" + id, "DELETE");
