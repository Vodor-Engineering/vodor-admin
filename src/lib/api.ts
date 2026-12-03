import { keepPreviousData, queryOptions } from "@tanstack/react-query";

// vodor-backend. Its session cookie is httpOnly, so this app never sees the token;
// the browser sends it with every call because of credentials: "include".
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// The API's {data, error, meta} envelope, or null for a 204.
async function request(path: string, init?: RequestInit) {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    // A FormData body sets its own multipart Content-Type.
    headers: typeof init?.body === "string" ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    // A proxy's own error page isn't our JSON, and statusText is empty over HTTP/2.
    throw new ApiError(res.status, body?.error?.code ?? "http_error", body?.error?.message ?? "Something went wrong. Try again.");
  }
  return body as { data?: unknown; meta?: unknown } | null;
}

export const api = <T>(path: string, init?: RequestInit) => request(path, init).then((b) => b?.data as T);

export type PageMeta = { page: number; per_page: number; total: number };

// A paged list: the data's fields plus meta.
const apiPage = <T>(path: string) =>
  request(path).then((b) => ({ ...(b?.data as T), meta: b?.meta as PageMeta }));

// "?a=1&b=x" from the set values, or "".
const qs = (params: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, String(v));
  return s.size ? `?${s}` : "";
};

const put = (body: unknown): RequestInit => ({ method: "PUT", body: JSON.stringify(body) });

export type Staff = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "staff";
  sections: string[];
};

// remember: stay logged in on this device for 30 days, not just until the browser closes.
export const login = (email: string, password: string, remember: boolean) =>
  api<{ staff: Staff }>("/v1/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, remember }),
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

// Dashboard, orders, customers and contact messages. Money is whole taka.
export type Dashboard = {
  orders: Record<OrderStatus | "total" | "sales" | "revenue", number>;
  products: { total: number; active: number };
  stock: { out: number; low: number };
  unread_inquiries: number;
  today: SalesTotals; // orders placed since midnight, Dhaka time
  month: SalesTotals; // ...and since the 1st
};

export const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => api<Dashboard>("/v1/admin/dashboard"),
});

// shipped: with the courier; completed: delivered and the cash collected;
// returned: the delivery failed or came back (stock back, like cancelled).
export const orderStatuses = ["pending", "processing", "shipped", "completed", "cancelled", "returned"] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export type Customer = { id: string; name: string; phone: string; address: string; created_at: string };

export type OrderItem = {
  id: string;
  product_id: string;
  variant_id: string;
  title: string;
  attrs: Record<string, string>;
  image: string; // the product's cover when ordered; "" if it had none
  price: number;
  quantity: number;
  variants?: Variant[]; // the product's variants today, to swap a size; only on a single order
};

export type Order = {
  id: string;
  number: number;
  customer_id: string;
  status: OrderStatus;
  name: string;
  phone: string;
  address: string;
  zone: string;
  note: string;
  coupon_code: string;
  subtotal: number;
  discount: number;
  shipping_fee: number;
  total: number;
  created_at: string;
  items?: OrderItem[]; // only on a single order
  events?: OrderEvent[]; // only on a single order, oldest first
};

// A line of an order's history: a status change, or a staff note when status is "".
export type OrderEvent = { id: string; by: string; status: OrderStatus | ""; note: string; created_at: string };

// from and to: Dhaka days (YYYY-MM-DD), both included. counts: orders in each
// status that match the rest of f.
export const ordersQuery = (f: { status?: string; zone?: string; q?: string; from?: string; to?: string; page?: number }) =>
  queryOptions({
    queryKey: ["orders", f],
    queryFn: () => apiPage<{ orders: Order[]; counts: Record<string, number> }>(`/v1/admin/orders${qs(f)}`),
    placeholderData: keepPreviousData,
  });

export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: ["orders", id],
    queryFn: () => api<{ order: Order }>(`/v1/admin/orders/${id}`).then((d) => d.order),
  });

export const setOrderStatus = (id: string, status: OrderStatus) =>
  api<{ order: Order }>(`/v1/admin/orders/${id}/status`, put({ status })).then((d) => d.order);

// The whole order as it should be: the API moves the stock and works out the totals again.
export type OrderEditInput = Pick<Order, "name" | "phone" | "address" | "zone" | "note"> & {
  items: { variant_id: string; quantity: number }[];
};
export const editOrder = (id: string, input: OrderEditInput) =>
  api<{ order: Order }>(`/v1/admin/orders/${id}`, put(input)).then((d) => d.order);

export const addOrderNote = (id: string, note: string) =>
  api<{ order: Order }>(`/v1/admin/orders/${id}/notes`, { method: "POST", body: JSON.stringify({ note }) }).then((d) => d.order);

export type CustomerSummary = Customer & { orders: number; spent: number };

// repeat: only customers with 2 or more orders. from and to: Dhaka days they first ordered, both included.
export const customersQuery = (f: { q?: string; repeat?: string; from?: string; to?: string; page?: number }) =>
  queryOptions({
    queryKey: ["customers", f],
    queryFn: () => apiPage<{ customers: CustomerSummary[] }>(`/v1/admin/customers${qs(f)}`),
    placeholderData: keepPreviousData,
  });

// A customer with a page of their orders, newest first.
export const customerQuery = (id: string, page: number) =>
  queryOptions({
    queryKey: ["customers", id, page],
    queryFn: () =>
      apiPage<{ customer: Customer; orders: Order[] }>(`/v1/admin/customers/${id}${qs({ page, per_page: 10 })}`),
    placeholderData: keepPreviousData,
  });

export const saveCustomer = (id: string, input: Pick<Customer, "name" | "phone" | "address">) =>
  api<{ customer: Customer }>(`/v1/admin/customers/${id}`, put(input)).then((d) => d.customer);

export type Inquiry = {
  id: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  read: boolean;
  created_at: string;
};

export const inquiriesQuery = (f: { unread?: boolean; page?: number }) =>
  queryOptions({
    queryKey: ["inquiries", f],
    queryFn: () =>
      apiPage<{ inquiries: Inquiry[] }>(`/v1/admin/inquiries${qs({ unread: f.unread ? "true" : "", page: f.page })}`),
    placeholderData: keepPreviousData,
  });

export const setInquiryRead = (id: string, read: boolean) => api<null>(`/v1/admin/inquiries/${id}`, put({ read }));

export const deleteInquiry = (id: string) => api<null>(`/v1/admin/inquiries/${id}`, { method: "DELETE" });

// Catalog: categories, products with their variants, and stock.
export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  position: number;
};
export type CategoryInput = Omit<Category, "id">;

// The public list (same rows and order as the admin one), so staff with the
// products section but not categories can still pick a product's category.
export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: () => api<{ categories: Category[] }>("/v1/categories").then((d) => d.categories),
});

export const saveCategory = (input: CategoryInput, id?: string) =>
  api<{ category: Category }>(id ? `/v1/admin/categories/${id}` : "/v1/admin/categories", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(input),
  }).then((d) => d.category);

export const deleteCategory = (id: string) => api<null>(`/v1/admin/categories/${id}`, { method: "DELETE" });

// Stores a WebP (see lib/webp) in the media bucket and returns its public URL.
export const uploadImage = (folder: "products" | "categories" | "banners" | "watermarks", webp: Blob) => {
  const form = new FormData();
  form.append("file", webp, "image.webp");
  return api<{ url: string }>(`/v1/admin/uploads/${folder}`, { method: "POST", body: form }).then((d) => d.url);
};

// Home page slides. The admin list has the hidden ones too, in display order.
export type Banner = {
  id: string;
  image: string;
  title: string;
  text: string;
  link: string;
  position: number;
  active: boolean;
};
export type BannerInput = Omit<Banner, "id">;

export const bannersQuery = queryOptions({
  queryKey: ["banners"],
  queryFn: () => api<{ banners: Banner[] }>("/v1/admin/banners").then((d) => d.banners),
});

export const saveBanner = (input: BannerInput, id?: string) =>
  api<{ banner: Banner }>(id ? `/v1/admin/banners/${id}` : "/v1/admin/banners", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(input),
  }).then((d) => d.banner);

export const deleteBanner = (id: string) => api<null>(`/v1/admin/banners/${id}`, { method: "DELETE" });

// A text page of the shop (policy, faq...): titled sections whose body is HTML.
export type PageSection = { title: string; body: string };
export type SitePage = { id: string; slug: string; title: string; sections: PageSection[] };
export type SitePageInput = Omit<SitePage, "id">;

export const pagesQuery = queryOptions({
  queryKey: ["pages"],
  queryFn: () => api<{ pages: SitePage[] }>("/v1/admin/pages").then((d) => d.pages),
});

export const savePage = (input: SitePageInput, id?: string) =>
  api<{ page: SitePage }>(id ? `/v1/admin/pages/${id}` : "/v1/admin/pages", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(input),
  }).then((d) => d.page);

export const deletePage = (id: string) => api<null>(`/v1/admin/pages/${id}`, { method: "DELETE" });

export type ProductOption = { name: string; values: string[] };
export type Variant = { id: string; attrs: Record<string, string>; stock: number };

export type Product = {
  id: string;
  category_id: string | null;
  category?: Category;
  title: string;
  slug: string;
  description: string; // HTML
  price: number;
  options: ProductOption[];
  images: string[];
  active: boolean;
  featured: boolean;
  variants: Variant[];
  created_at: string;
};

// stock null keeps a saved variant's stock (a new one starts at 0), so saving a
// form opened before a sale can't undo it.
export type ProductInput = Omit<Product, "id" | "category" | "variants" | "created_at"> & {
  variants: { attrs: Record<string, string>; stock: number | null }[];
};

// category: an id or "none"; status: "active" or "hidden"; stock: "out".
export const productsQuery = (f: { q?: string; category?: string; status?: string; stock?: string; page?: number }) =>
  queryOptions({
    queryKey: ["products", f],
    queryFn: () => apiPage<{ products: Product[] }>(`/v1/admin/products${qs(f)}`),
    placeholderData: keepPreviousData,
  });

export const productQuery = (id: string) =>
  queryOptions({
    queryKey: ["products", id],
    queryFn: () => api<{ product: Product }>(`/v1/admin/products/${id}`).then((d) => d.product),
  });

export const saveProduct = (input: ProductInput, id?: string) =>
  api<{ product: Product }>(id ? `/v1/admin/products/${id}` : "/v1/admin/products", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(input),
  }).then((d) => d.product);

export const deleteProduct = (id: string) => api<null>(`/v1/admin/products/${id}`, { method: "DELETE" });

export type StockRow = {
  variant_id: string;
  product_id: string;
  title: string;
  category: string; // its name, "" for none
  attrs: Record<string, string>;
  stock: number;
  active: boolean; // the product is on the shop
};

export const stockQuery = (f: { q?: string; level?: string; category?: string; page?: number }) =>
  queryOptions({
    queryKey: ["stock", f],
    queryFn: () => apiPage<{ variants: StockRow[] }>(`/v1/admin/inventory${qs(f)}`),
    placeholderData: keepPreviousData,
  });

export const setStock = (variantId: string, stock: number) =>
  api<{ variant: Variant }>(`/v1/admin/inventory/${variantId}`, put({ stock })).then((d) => d.variant);

// A discount code. Dates are instants (see dayStart in lib/format); null means no limit.
export type Coupon = {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  value: number; // percent off, or taka off
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  active: boolean;
  used: number; // orders that took it, cancelled and returned left out
};
export type CouponInput = Omit<Coupon, "id" | "used">;

export const couponsQuery = queryOptions({
  queryKey: ["coupons"],
  queryFn: () => api<{ coupons: Coupon[] }>("/v1/admin/coupons").then((d) => d.coupons),
});

export const saveCoupon = (input: CouponInput, id?: string) =>
  api<{ coupon: Coupon }>(id ? `/v1/admin/coupons/${id}` : "/v1/admin/coupons", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(input),
  }).then((d) => d.coupon);

export const deleteCoupon = (id: string) => api<null>(`/v1/admin/coupons/${id}`, { method: "DELETE" });

// The shop's one settings row. Until it's saved the API returns empty defaults
// and checkout stays closed.
export type ShippingZone = { name: string; fee: number };
export type StoreSettings = {
  store_name: string;
  phone: string;
  email: string;
  address: string;
  checkout_open: boolean;
  shipping_zones: ShippingZone[];
  watermark: Watermark;
};

// The logo stamped on new product photos. Size is the logo's width in percent of the part of
// the photo the shop shows; an empty logo is the Vodor one.
export type Watermark = {
  on: boolean;
  logo: string;
  position: "top-left" | "top-right" | "center" | "bottom-left" | "bottom-right";
  size: number;
  opacity: number;
};

// The shop's public site info: its store details and watermark, for any staff member (the invoice, photo uploads).
export const siteQuery = queryOptions({
  queryKey: ["site"],
  queryFn: () => api<{ settings: StoreSettings }>("/v1/site").then((d) => d.settings),
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: () => api<{ settings: StoreSettings }>("/v1/admin/settings").then((d) => d.settings),
});

// Left out, the watermark keeps its saved value: it has its own page.
export const saveSettings = (input: Omit<StoreSettings, "watermark"> & { watermark?: Watermark }) =>
  api<{ settings: StoreSettings }>("/v1/admin/settings", put(input)).then((d) => d.settings);

// Orders by the Dhaka day they were placed. Sales leaves out cancelled orders;
// revenue is completed orders only. Without from/to the API gives the last 30 days.
export type SalesTotals = { orders: number; sales: number; revenue: number };
export type SalesReport = { from: string; to: string; days: (SalesTotals & { date: string })[]; total: SalesTotals };

export const salesQuery = (f: { from?: string; to?: string }) =>
  queryOptions({
    queryKey: ["sales", f],
    queryFn: () => api<SalesReport>(`/v1/admin/reports/sales${qs(f)}`),
    placeholderData: keepPreviousData,
  });

// Signs out every other session of this account; this one gets a new cookie.
export const changePassword = (current_password: string, new_password: string) =>
  api<{ staff: Staff }>("/v1/admin/auth/password", {
    method: "POST",
    body: JSON.stringify({ current_password, new_password }),
  });
