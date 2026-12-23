// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dataDirectory = path.join(root, 'data');
const dataFile = path.join(dataDirectory, `.integration-${randomUUID()}.json`);
const serverPath = path.join(root, 'server', 'index.mjs');
let provider;
let providerUrl;
let providerMode = 'timeout';
let receivedModel = null;
let serverProcess;
let port;
let baseUrl;
let cookie;
let csrfToken;
let email;
let password;

async function reservePort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const address = listener.address();
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return address.port;
}

async function startApplication() {
  port = await reservePort();
  const env = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    WINDIR: process.env.WINDIR,
    NODE_ENV: 'development',
    PORT: String(port),
    TECHFIX_DATA_FILE: dataFile,
    AI_API_KEY: 'integration-test-key',
    AI_API_URL: providerUrl,
    AI_MODEL: 'integration-test-model',
    AI_TIMEOUT_MS: '1000',
  };
  serverProcess = spawn(process.execPath, [serverPath], {
    cwd: root,
    env,
    stdio: 'ignore',
  });
  baseUrl = `http://127.0.0.1:${port}`;

  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) throw new Error(`API process exited with ${serverProcess.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/auth/status`);
      if (response.ok) return;
    } catch {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  throw new Error('API process did not become ready');
}

async function stopApplication() {
  if (!serverProcess || serverProcess.exitCode !== null) return;
  const exited = once(serverProcess, 'exit');
  serverProcess.kill('SIGTERM');
  let timer;
  await Promise.race([exited, new Promise(resolve => { timer = setTimeout(resolve, 5000); })]);
  clearTimeout(timer);
  serverProcess = null;
}

async function apiRequest(route, options = {}) {
  return fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...options.headers,
    },
  });
}

function client(id, name = `Client ${id}`) {
  return {
    id,
    name,
    email: `${id}@example.test`,
    phone: '',
    address: '',
    plan: 'Básico',
    status: 'Ativo',
    nextPayment: '2026-12-23',
    contractStart: '2026-12-23',
    notes: '',
    equipment: [],
  };
}

describe('server integration boundaries', () => {
  beforeAll(async () => {
    provider = createServer((req, res) => {
      let requestBody = '';
      req.setEncoding('utf8');
      req.on('data', chunk => { requestBody += chunk; });
      req.on('end', () => {
        try {
          receivedModel = JSON.parse(requestBody).model;
        } catch {
          receivedModel = null;
        }

        if (providerMode === 'valid') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ choices: [{ message: { content: 'Resposta de teste' } }] }));
          return;
        }
        if (providerMode === 'invalid') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ choices: [{ message: { content: null } }] }));
          return;
        }

        const timer = setTimeout(() => {
          if (!res.destroyed) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ choices: [{ message: { content: 'Delayed answer' } }] }));
          }
        }, 3000);
        res.on('close', () => clearTimeout(timer));
      });
    });
    provider.listen(0, '127.0.0.1');
    await once(provider, 'listening');
    providerUrl = `http://127.0.0.1:${provider.address().port}/chat`;
    await rm(dataFile, { force: true });
    await startApplication();
  }, 15000);

  afterAll(async () => {
    await stopApplication();
    if (provider?.listening) {
      provider.close();
      await once(provider, 'close');
    }
    await rm(dataFile, { force: true });
    const prefix = path.basename(dataFile);
    for (const name of await readdir(dataDirectory)) {
      if (name.startsWith(`${prefix}.`) && name.endsWith('.tmp')) {
        await rm(path.join(dataDirectory, name), { force: true });
      }
    }
  });

  it('validates and protects client writes, persists concurrent saves, and reports provider timeouts', async () => {
    email = `integration-${randomUUID()}@example.test`;
    password = `Integration-${randomUUID()}-123`;

    const registration = await apiRequest('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Integration Admin', email, password }),
    });
    expect(registration.status).toBe(201);
    expect(registration.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/i);
    cookie = registration.headers.get('set-cookie').split(';')[0];

    const csrfResponse = await apiRequest('/api/csrf-token');
    expect(csrfResponse.status).toBe(200);
    csrfToken = (await csrfResponse.json()).csrfToken;

    const invalid = await apiRequest('/api/clients/invalid-client', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ ...client('invalid-client'), plan: 'Unknown' }),
    });
    expect(invalid.status).toBe(400);

    const noCsrf = await apiRequest('/api/clients/no-csrf', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(client('no-csrf')),
    });
    expect(noCsrf.status).toBe(403);

    const firstSave = await apiRequest('/api/clients/first-client', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify(client('first-client', 'Persisted Client')),
    });
    expect(firstSave.status).toBe(200);
    const firstSavedRecord = (await firstSave.json()).record;
    expect(firstSavedRecord.name).toBe('Persisted Client');
    expect(firstSavedRecord.createdAt).toEqual(expect.any(String));
    expect(firstSavedRecord.equipment).toEqual([]);

    const concurrentIds = Array.from({ length: 8 }, (_, index) => `concurrent-${index}`);
    const saves = await Promise.all(concurrentIds.map((id, index) => {
      const requestBody = client(id);
      if (index === 0) delete requestBody.equipment;
      return apiRequest(`/api/clients/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify(requestBody),
      });
    }));
    expect(saves.map(response => response.status)).toEqual(concurrentIds.map(() => 200));

    providerMode = 'valid';
    const validAiResponse = await apiRequest('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ message: 'Pergunta de teste', history: [] }),
    });
    expect(validAiResponse.status).toBe(200);
    expect(await validAiResponse.json()).toEqual({ reply: 'Resposta de teste' });
    expect(receivedModel).toBe('integration-test-model');

    providerMode = 'invalid';
    const invalidAiResponse = await apiRequest('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ message: 'Resposta inválida', history: [] }),
    });
    expect(invalidAiResponse.status).toBe(502);

    providerMode = 'timeout';
    const timeout = await apiRequest('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ message: 'Wait for the provider', history: [] }),
    });
    expect(timeout.status).toBe(504);
    expect(timeout.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/i);

    const beforeRestart = await apiRequest('/api/bootstrap');
    expect(beforeRestart.status).toBe(200);
    expect((await beforeRestart.json()).clients).toHaveLength(9);

    await stopApplication();
    await startApplication();

    const login = await apiRequest('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    expect(login.status).toBe(200);
    cookie = login.headers.get('set-cookie').split(';')[0];
    const afterRestart = await apiRequest('/api/bootstrap');
    expect(afterRestart.status).toBe(200);
    const persistedIds = (await afterRestart.json()).clients.map(item => item.id);
    expect(persistedIds).toEqual(expect.arrayContaining(['first-client', ...concurrentIds]));
  }, 20000);
});
