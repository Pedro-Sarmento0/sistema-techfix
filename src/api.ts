export type AuditEntry = {
  id: string;
  entity: 'admin' | 'client' | 'ticket' | 'system';
  action: 'create' | 'update' | 'delete' | 'login' | 'logout' | 'migrate' | 'backup';
  title: string;
  description: string;
  actor: string;
  createdAt: string;
  snapshot?: unknown;
};

export type Admin = { id: string; name: string; email: string; role: 'admin' | 'operator' };
export type ApiRecordResponse<T> = { record: T; audit: AuditEntry };

export type PaginatedResponse<T> = {
  clients?: T[];
  tickets?: T[];
  audit?: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type CollectionSuggestion = {
  priority: 'Alta' | 'Media' | 'Baixa';
  reason: string;
  message: string;
};

let csrfToken: string | null = null;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...options.headers as Record<string, string> };
  if (csrfToken && (options.method === 'POST' || options.method === 'PUT' || options.method === 'DELETE')) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const response = await fetch(path, { ...options, credentials: 'same-origin', headers });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error || 'Não foi possível concluir a operação.');
  }
  return response.status === 204 ? (undefined as T) : response.json() as Promise<T>;
}

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export async function fetchCsrfToken() {
  const response = await fetch('/api/csrf-token', { credentials: 'same-origin' });
  if (response.ok) {
    const data = await response.json();
    csrfToken = data.csrfToken || null;
  }
}

export function getAuthStatus() {
  return request<{ authenticated: boolean }>('/api/auth/status');
}

export function getBootstrap<T>() {
  return request<{ admin: Admin; users: Admin[]; clients: T[]; tickets: T[]; audit: AuditEntry[] }>('/api/bootstrap');
}

export function getClients<T>(params?: { page?: number; limit?: number; status?: string; search?: string }) {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.status) searchParams.set('status', params.status);
  if (params?.search) searchParams.set('search', params.search);
  const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
  return request<PaginatedResponse<T>>(`/api/clients${query}`);
}

export function getTickets<T>(params?: { page?: number; limit?: number; status?: string; search?: string }) {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.status) searchParams.set('status', params.status);
  if (params?.search) searchParams.set('search', params.search);
  const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
  return request<PaginatedResponse<T>>(`/api/tickets${query}`);
}

export function getAudit(params?: { page?: number; limit?: number; search?: string }) {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.search) searchParams.set('search', params.search);
  const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
  return request<PaginatedResponse<AuditEntry>>(`/api/audit${query}`);
}

export async function register(name: string, email: string, password: string) {
  const result = await request<{ admin: Admin }>('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
  await fetchCsrfToken();
  return result;
}

export async function login(email: string, password: string) {
  const result = await request<{ admin: Admin }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  await fetchCsrfToken();
  return result;
}

export async function logout() {
  const result = await request<void>('/api/auth/logout', { method: 'POST' });
  setCsrfToken(null);
  return result;
}

export function saveClient<T extends { id: string }>(client: T) {
  return request<ApiRecordResponse<T>>(`/api/clients/${encodeURIComponent(client.id)}`, { method: 'PUT', body: JSON.stringify(client) });
}

export function deleteClient(id: string) {
  return request<{ audit: AuditEntry }>(`/api/clients/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function saveTicket<T extends { id: string }>(ticket: T) {
  return request<ApiRecordResponse<T>>(`/api/tickets/${encodeURIComponent(ticket.id)}`, { method: 'PUT', body: JSON.stringify(ticket) });
}

export function deleteTicket(id: string) {
  return request<{ audit: AuditEntry }>(`/api/tickets/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getBackup() {
  return request<{ exportedAt: string; admin: Admin; clients: unknown[]; tickets: unknown[]; audit: AuditEntry[] }>('/api/backup');
}

export async function createUser(name: string, email: string, password: string, role: Admin['role']) {
  return request<{ user: Admin; audit: AuditEntry }>('/api/users', { method: 'POST', body: JSON.stringify({ name, email, password, role }) });
}

export function healthCheck() {
  return request<{ status: string; timestamp: string; database: string; uptime: number }>('/api/health');
}

export async function resetMonthlyPlans() {
  return request<{ updated: number; message: string }>('/api/clients/reset-monthly', { method: 'POST' });
}

export function suggestCollection(clientId: string) {
  return request<{ suggestion: CollectionSuggestion }>('/api/ai/collection-suggestion', {
    method: 'POST',
    body: JSON.stringify({ clientId }),
  });
}
