export interface Customer {
  business_category?: string;
  peachtree_id?: string;
  gov_prefix?: string;
  gov_contract_no?: string;
  building_address?: string;
  whatsapp?: string;
  email?: string;
  contract_area_code?: string;
  primary_contract_no?: string;
  created_by_name?: string;
  created_at?: string;
  name_en?: string;
  customer_type?: string;
  region?: string;
  grade?: string;
  enabled?: boolean;
  accounting_contact?: string;
  j_number?: string;
  contacts_json?: {
    id?: number;
    name?: string;
    position?: string;
    phone?: string;
    primary?: boolean;
    whatsapp?: string;
    email?: string;
    notes?: string;
    default_contact?: boolean;
  }[];
  addresses_json?: {
    defaultTl?: string;
    region: string;
    address: string;
    addressEn: string;
    noPhoto: boolean;
    reason: string;
  }[];
  id: number;
  name: string;
  address: string;
  contact: string;
  phone: string;
}
export interface Contract extends Customer {
  customer_id: number;
  contract_no: string;
  eca_code: string;
  legacy_no: string;
  contact_id?: number;
}
export interface CustomerContact {
  id: number;
  customer_id: number;
  name: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  position?: string;
  notes?: string;
  default_contact: boolean;
}
export function api<T = void>(
  path: string,
  method?: string,
  body?: unknown,
  key?: string,
): Promise<T>;
export async function api(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<unknown> {
  const response = await fetch("/api/v1/" + path, {
    method,
    headers: {
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      "X-EC-Request": "1",
      ...(key ? { "X-Idempotency-Key": key } : {}),
    },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  if (response.status === 401) window.dispatchEvent(new Event("signed-out"));
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw Object.assign(new Error(String(response.status)), {
      code: error?.code,
      data: error?.data,
    });
  }
  const text = await response.text();
  return text ? JSON.parse(text).data : undefined;
}
