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

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

let csrfToken: string | null = null;

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly requestId?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = options.method?.toUpperCase() || 'GET';
  const isMutation = ['POST', 'PUT', 'DELETE'].includes(method);
  const requiresCsrf = isMutation && !['/api/auth/login', '/api/auth/register'].includes(path);

  if (requiresCsrf && !csrfToken) await fetchCsrfToken();

  const send = () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...options.headers as Record<string, string> };
    if (csrfToken && isMutation) headers['X-CSRF-Token'] = csrfToken;
    return fetch(path, { ...options, credentials: 'same-origin', headers });
  };

  let response = await send();
  if (response.status === 403 && requiresCsrf) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    if (body?.error === 'Token CSRF inválido ou expirado.') {
      await fetchCsrfToken();
      response = await send();
    } else {
      throw new ApiError(body?.error || 'Não foi possível concluir a operação.', response.status, response.headers?.get('x-request-id') || undefined);
    }
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    if (response.status === 401) csrfToken = null;
    throw new ApiError(body?.error || 'Não foi possível concluir a operação.', response.status, response.headers?.get('x-request-id') || undefined);
  }
  return response.status === 204 ? (undefined as T) : response.json() as Promise<T>;
}

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export async function fetchCsrfToken() {
  csrfToken = null;
  const response = await fetch('/api/csrf-token', { credentials: 'same-origin' });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    if (response.status === 401) csrfToken = null;
    throw new ApiError(body?.error || 'Não foi possível atualizar a proteção da sessão.', response.status, response.headers?.get('x-request-id') || undefined);
  }
  const data = await response.json() as { csrfToken?: string };
  if (!data.csrfToken) throw new ApiError('O servidor não retornou um token de segurança.', response.status);
  csrfToken = data.csrfToken;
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

export async function chatWithAssistant(message: string, history: ChatMessage[], signal?: AbortSignal) {
  try {
    return await request<{ reply: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;

    if (error instanceof ApiError) {
      const messages: Record<number, string> = {
        400: 'Não foi possível enviar essa pergunta. Revise o texto e tente novamente.',
        401: 'Sua sessão expirou. Entre novamente para continuar.',
        403: 'A proteção da sessão expirou. Atualize a página e tente novamente.',
        429: 'Limite de mensagens atingido. Tente novamente em alguns minutos.',
        502: 'Não foi possível gerar uma resposta agora. Tente novamente.',
        503: 'Assistente temporariamente indisponível. Tente novamente mais tarde.',
        504: 'A resposta demorou demais. Sua pergunta foi mantida para tentar novamente.',
      };
      throw new ApiError(messages[error.status] || 'Não foi possível obter uma resposta. Tente novamente.', error.status, error.requestId);
    }

    throw new Error('Não foi possível conectar ao assistente. Verifique sua conexão e tente novamente.');
  }
}
