import { queryOptions } from "@tanstack/react-query";

// vodor-backend. Its session cookie is httpOnly, so this app never sees the token;
// the browser sends it with every call because of credentials: "include".
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.code ?? "http_error", body?.error?.message ?? res.statusText);
  }
  return body?.data as T;
}

export type Staff = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "staff";
  sections: string[];
};

export const login = (email: string, password: string) =>
  api<{ staff: Staff }>("/v1/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }).then((d) => d.staff);

export const logout = () => api<null>("/v1/admin/auth/logout", { method: "POST" });

// The signed-in staff member. A 401 means "not logged in", so never retry it.
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: () => api<{ staff: Staff }>("/v1/admin/auth/me").then((d) => d.staff),
  retry: false,
});

export const isUnauthenticated = (e: unknown) => e instanceof ApiError && e.status === 401;

// Owner-only staff management. sections are the stored ones (empty for owners).
export type StaffMember = Staff & { active: boolean; last_login_at: string | null; created_at: string };
export type StaffInput = Pick<StaffMember, "name" | "email" | "role" | "sections" | "active"> & {
  password: string; // empty on edit keeps the current password
};

export const staffQuery = queryOptions({
  queryKey: ["staff"],
  queryFn: () => api<{ staff: StaffMember[] }>("/v1/admin/staff").then((d) => d.staff),
});

export const saveStaff = (input: StaffInput, id?: string) =>
  api<{ staff: StaffMember }>(id ? `/v1/admin/staff/${id}` : "/v1/admin/staff", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(input),
  }).then((d) => d.staff);

export const deleteStaff = (id: string) => api<null>(`/v1/admin/staff/${id}`, { method: "DELETE" });
