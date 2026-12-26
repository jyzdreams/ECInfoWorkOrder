export interface Customer {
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
}
export function api<T = void>(
  path: string,
  method?: string,
  body?: unknown,
): Promise<T>;
export async function api(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<unknown> {
  const response = await fetch("/api/v1/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-EC-Request": "1" },
    body: JSON.stringify(body),
  });
  if (response.status === 401) window.dispatchEvent(new Event("signed-out"));
  if (!response.ok) throw new Error(String(response.status));
  const text = await response.text();
  return text ? JSON.parse(text).data : undefined;
}
