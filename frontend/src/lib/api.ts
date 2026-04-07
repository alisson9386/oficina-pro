import axios from "axios";

// ─── AXIOS INSTANCE ──────────────────────────────────────────
export const api = axios.create({
  baseURL: (import.meta as any).env?.VITE_API_URL || "http://localhost:3333",
  headers: { "Content-Type": "application/json" },
});

// Interceptor: injeta token JWT em toda requisição
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("@oficina:token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Interceptor: redireciona para login em 401
api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("@oficina:token");
      localStorage.removeItem("@oficina:user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// ─── TYPES ───────────────────────────────────────────────────
export type UserRole = "OWNER" | "MECHANIC" | "RECEPTIONIST";
export type OSStatus = "BUDGET" | "APPROVED" | "IN_PROGRESS" | "WAITING_PART" | "DONE" | "DELIVERED" | "CANCELLED";
export type PaymentMethod = "CASH" | "PIX" | "DEBIT_CARD" | "CREDIT_CARD" | "INSTALLMENT" | "BANK_TRANSFER" | "CHECK";

export interface User { id: number; name: string; email: string; role: UserRole; mechanicId?: number; }
export interface Client { id: number; name: string; cpfCnpj?: string; phone?: string; email?: string; address?: string; notes?: string; vehicles?: Vehicle[]; }
export interface Vehicle { id: number; clientId: number; client?: Client; plate: string; brand: string; model: string; year: number; color?: string; km?: number; fuel?: string; serviceOrders?: ServiceOrder[]; }
export interface Mechanic { id: number; userId: number; user: { name: string; email: string }; phone?: string; role: string; active: boolean; _count?: { serviceOrders: number }; }
export interface ServiceCatalog { id: number; name: string; description?: string; basePrice: number; estimatedTime?: number; }
export interface Part { id: number; name: string; code?: string; brand?: string; unit: string; costPrice: number; salePrice: number; stock: number; minStock: number; }
export interface OSService { id: number; name: string; quantity: number; unitPrice: number; total: number; catalog?: ServiceCatalog; }
export interface OSPart { id: number; name: string; quantity: number; costPrice: number; salePrice: number; total: number; }
export interface Payment { id: number; method: PaymentMethod; amount: number; installments?: number; notes?: string; paidAt: string; }
export interface OSHistory { id: number; fromStatus?: OSStatus; toStatus: OSStatus; notes?: string; changedBy?: string; createdAt: string; }
export interface ServiceOrder {
  id: number; number: string; vehicleId: number; vehicle: Vehicle; mechanicId?: number; mechanic?: Mechanic;
  status: OSStatus; complaint: string; diagnosis?: string; internalNotes?: string; kmEntry?: number;
  entryDate: string; expectedDate?: string; completedDate?: string; deliveredDate?: string;
  approved: boolean; approvedAt?: string; discount: number;
  totalServices: number; totalParts: number; totalAmount: number; paidAmount: number;
  services: OSService[]; parts: OSPart[]; payments: Payment[]; history?: OSHistory[];
}

export interface Paginated<T> { data: T[]; total: number; page: number; limit: number; }

// ─── AUTH ─────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) => api.post<{ token: string; user: User }>("/auth/login", { email, password }),
  me: () => api.get<User>("/auth/me"),
};

// ─── CLIENTS ─────────────────────────────────────────────────
export const clientsApi = {
  list: (params?: { search?: string; page?: number; limit?: number }) => api.get<Paginated<Client>>("/clients", { params }),
  get: (id: number) => api.get<Client>(`/clients/${id}`),
  create: (data: Partial<Client>) => api.post<Client>("/clients", data),
  update: (id: number, data: Partial<Client>) => api.put<Client>(`/clients/${id}`, data),
  remove: (id: number) => api.delete(`/clients/${id}`),
  serviceOrders: (id: number) => api.get<ServiceOrder[]>(`/clients/${id}/service-orders`),
};

// ─── VEHICLES ─────────────────────────────────────────────────
export const vehiclesApi = {
  list: (params?: { search?: string; clientId?: number; page?: number }) => api.get<Paginated<Vehicle>>("/vehicles", { params }),
  get: (id: number) => api.get<Vehicle>(`/vehicles/${id}`),
  create: (data: Partial<Vehicle>) => api.post<Vehicle>("/vehicles", data),
  update: (id: number, data: Partial<Vehicle>) => api.put<Vehicle>(`/vehicles/${id}`, data),
  remove: (id: number) => api.delete(`/vehicles/${id}`),
};

// ─── MECHANICS ────────────────────────────────────────────────
export const mechanicsApi = {
  list: () => api.get<Mechanic[]>("/mechanics"),
  get: (id: number) => api.get<Mechanic>(`/mechanics/${id}`),
  create: (data: any) => api.post<Mechanic>("/mechanics", data),
  update: (id: number, data: any) => api.put<Mechanic>(`/mechanics/${id}`, data),
};

// ─── SERVICE ORDERS ───────────────────────────────────────────
export const ordersApi = {
  list: (params?: { status?: string; search?: string; mechanicId?: number; page?: number; limit?: number }) => api.get<Paginated<ServiceOrder>>("/service-orders", { params }),
  get: (id: number) => api.get<ServiceOrder>(`/service-orders/${id}`),
  create: (data: any) => api.post<ServiceOrder>("/service-orders", data),
  update: (id: number, data: any) => api.put<ServiceOrder>(`/service-orders/${id}`, data),
  updateStatus: (id: number, status: OSStatus, notes?: string) => api.patch<ServiceOrder>(`/service-orders/${id}/status`, { status, notes }),
  approve: (id: number) => api.patch<ServiceOrder>(`/service-orders/${id}/approve`),
  addService: (id: number, data: any) => api.post(`/service-orders/${id}/services`, data),
  removeService: (id: number, serviceId: number) => api.delete(`/service-orders/${id}/services/${serviceId}`),
  addPart: (id: number, data: any) => api.post(`/service-orders/${id}/parts`, data),
  removePart: (id: number, partId: number) => api.delete(`/service-orders/${id}/parts/${partId}`),
  print: (id: number) => api.get<ServiceOrder>(`/service-orders/${id}/print`),
};

// ─── PAYMENTS ────────────────────────────────────────────────
export const paymentsApi = {
  add: (data: { osId: number; method: PaymentMethod; amount: number; installments?: number; notes?: string }) => api.post<Payment>("/payments", data),
  remove: (id: number) => api.delete(`/payments/${id}`),
};

// ─── CATALOG ─────────────────────────────────────────────────
export const catalogApi = {
  list: () => api.get<ServiceCatalog[]>("/catalog"),
  create: (data: any) => api.post<ServiceCatalog>("/catalog", data),
  update: (id: number, data: any) => api.put<ServiceCatalog>(`/catalog/${id}`, data),
  remove: (id: number) => api.delete(`/catalog/${id}`),
};

// ─── PARTS ───────────────────────────────────────────────────
export const partsApi = {
  list: (search?: string) => api.get<Part[]>("/parts", { params: { search } }),
  create: (data: any) => api.post<Part>("/parts", data),
  update: (id: number, data: any) => api.put<Part>(`/parts/${id}`, data),
};

// ─── DASHBOARD ────────────────────────────────────────────────
export const dashboardApi = {
  get: () => api.get("/dashboard"),
  revenue: () => api.get("/dashboard/revenue"),
};

// ─── HELPERS ─────────────────────────────────────────────────
export const fmtCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDate = (d?: string | null) => d ? new Date(d + (d.includes("T") ? "" : "T00:00:00")).toLocaleDateString("pt-BR") : "-";
export const fmtDatetime = (d?: string | null) => d ? new Date(d).toLocaleString("pt-BR") : "-";

export const STATUS_LABELS: Record<OSStatus, string> = {
  BUDGET: "Orçamento", APPROVED: "Aprovada", IN_PROGRESS: "Em Manutenção",
  WAITING_PART: "Aguard. Peça", DONE: "Finalizada", DELIVERED: "Entregue", CANCELLED: "Cancelada",
};
export const STATUS_COLORS: Record<OSStatus, { color: string; bg: string; text: string }> = {
  BUDGET:       { color: "#F59E0B", bg: "#FEF3C7", text: "#92400E" },
  APPROVED:     { color: "#6366F1", bg: "#EEF2FF", text: "#3730A3" },
  IN_PROGRESS:  { color: "#3B82F6", bg: "#DBEAFE", text: "#1D4ED8" },
  WAITING_PART: { color: "#F97316", bg: "#FFEDD5", text: "#9A3412" },
  DONE:         { color: "#10B981", bg: "#D1FAE5", text: "#065F46" },
  DELIVERED:    { color: "#6B7280", bg: "#F3F4F6", text: "#374151" },
  CANCELLED:    { color: "#EF4444", bg: "#FEE2E2", text: "#991B1B" },
};
export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Dinheiro", PIX: "PIX", DEBIT_CARD: "Débito", CREDIT_CARD: "Crédito",
  INSTALLMENT: "Parcelado", BANK_TRANSFER: "Transferência", CHECK: "Cheque",
};
export const STATUS_NEXT: Partial<Record<OSStatus, OSStatus>> = {
  BUDGET: "APPROVED", APPROVED: "IN_PROGRESS", IN_PROGRESS: "DONE", DONE: "DELIVERED",
};
