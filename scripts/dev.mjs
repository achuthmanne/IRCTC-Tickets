import { spawn } from 'node:child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const useHttps = process.argv.includes('--https');

function launch(name, args, color, extraEnv = {}) {
  const child = spawn(npmCmd, args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
    env: { ...process.env, ...extraEnv },
  });

  const prefix = `${color}[${name}]\x1b[0m `;
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) process.stdout.write(`${prefix}${line}\n`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) process.stderr.write(`${prefix}${line}\n`);
    }
  });
  return child;
}

const server = launch('server', ['--prefix', 'server', 'run', 'dev'], '\x1b[36m');
const client = launch(
  'client',
  ['--prefix', 'client', 'run', 'dev'],
  '\x1b[33m',
  useHttps ? { VITE_HTTPS: '1' } : {}
);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
