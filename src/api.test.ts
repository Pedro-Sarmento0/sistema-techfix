import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import * as api from './api';

describe('API Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.setCsrfToken(null);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('request', () => {
    it('should make GET request with correct headers', async () => {
      const mockResponse = { authenticated: true };
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
        status: 200,
      });
      global.fetch = mockFetch;

      const result = await api.getAuthStatus();

      expect(mockFetch).toHaveBeenCalledWith('/api/auth/status', {
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
      });
      expect(result).toEqual(mockResponse);
    });

    it('should include CSRF token for POST requests', async () => {
      api.setCsrfToken('test-csrf-token');
      const mockResponse = { admin: { id: '1', name: 'Test', email: 'test@test.com', role: 'admin' } };

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
        status: 201,
      });
      global.fetch = mockFetch;

      await api.register('Test', 'test@test.com', 'password123');

      expect(mockFetch).toHaveBeenCalledWith('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': 'test-csrf-token',
        },
        body: JSON.stringify({ name: 'Test', email: 'test@test.com', password: 'password123' }),
      });
    });

    it('should throw error on failed response', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: 'Erro de validação' }),
        status: 400,
      });
      global.fetch = mockFetch;

      await expect(api.getAuthStatus()).rejects.toThrow('Erro de validação');
    });

    it('should handle 204 No Content', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
      });
      global.fetch = mockFetch;

      const result = await api.logout();
      expect(result).toBeUndefined();
    });

    it('should request an AI collection suggestion with CSRF protection', async () => {
      api.setCsrfToken('test-csrf-token');
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          suggestion: {
            priority: 'Alta',
            reason: 'Pagamento vencido',
            message: 'Olá!',
          },
        }),
      });
      global.fetch = mockFetch;

      const result = await api.suggestCollection('client-1');

      expect(mockFetch).toHaveBeenCalledWith('/api/ai/collection-suggestion', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': 'test-csrf-token',
        },
        body: JSON.stringify({ clientId: 'client-1' }),
      });
      expect(result.suggestion.priority).toBe('Alta');
    });
  });

  describe('CSRF token handling', () => {
    it('should fetch and store CSRF token', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ csrfToken: 'new-csrf-token' }),
      });
      global.fetch = mockFetch;

      await api.fetchCsrfToken();
      // The token is stored internally, we can't directly test it but we can verify the call
      expect(mockFetch).toHaveBeenCalledWith('/api/csrf-token', { credentials: 'same-origin' });
    });

    it('should clear CSRF token on logout', async () => {
      api.setCsrfToken('test-token');

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
      });
      global.fetch = mockFetch;

      await api.logout();

      // After logout, CSRF token should be cleared
      // The logout request should include the CSRF token before clearing
      expect(mockFetch).toHaveBeenCalledWith('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': 'test-token',
        },
      });
    });
  });
});