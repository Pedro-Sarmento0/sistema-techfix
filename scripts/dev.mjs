import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const node = process.execPath;

const children = [
  {
    name: 'Techfix API',
    command: node,
    args: [path.join(root, 'server', 'index.mjs')],
  },
  {
    name: 'Vite',
    command: node,
    args: [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')],
  },
];

const running = [];
let shuttingDown = false;

function stopAll(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of running) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(exitCode), 300);
}

for (const service of children) {
  const child = spawn(service.command, service.args, {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  });
  running.push(child);

  child.on('error', (error) => {
    console.error(`[${service.name}] Não foi possível iniciar: ${error.message}`);
    stopAll(1);
  });

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(`[${service.name}] encerrou (code=${code}, signal=${signal}).`);
      stopAll(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
