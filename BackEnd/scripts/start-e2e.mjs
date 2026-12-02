import { spawn } from 'node:child_process';

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl || new URL(databaseUrl).pathname.replace(/^\//, '') !== 'vybern_test') {
  throw new Error('E2E_DATABASE_URL must target the dedicated vybern_test database.');
}

const child = spawn('npx', ['tsx', 'src/server.ts'], {
  cwd: new URL('..', import.meta.url),
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'development',
    PORT: process.env.E2E_PORT ?? '3101',
    HOST: '127.0.0.1',
    DATABASE_URL: databaseUrl,
    CORS_ORIGIN: process.env.E2E_ORIGIN ?? 'http://127.0.0.1:3100',
    SMS_PROVIDER: 'development',
    PAYMENT_PROVIDER: 'mock',
    MEDIA_STORAGE_PATH: '/private/tmp/vybern-e2e-media',
  },
});
child.once('exit', (code) => process.exit(code ?? 1));
