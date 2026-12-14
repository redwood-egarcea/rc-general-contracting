import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { randomBytes, createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

const isolated = process.argv.includes('--admin-tests');
const directory = isolated ? '.wrangler/admin-tests' : '.wrangler/test';
// A separate preview configuration keeps local credentials out of all dist artifacts.
const config = JSON.parse(await readFile('dist/server/wrangler.json', 'utf8'));
config.main = resolve('dist/server', config.main);
config.assets.directory = resolve('dist/server', config.assets.directory);
config.vars.APP_ENV = 'development';
config.vars.ALLOWED_HOSTNAMES = 'localhost,127.0.0.1';
// The viewport matrix reloads pages far faster than a visitor. Enforcement is
// tested separately with the production guard and explicit limiter responses.
for (const limiter of config.ratelimits ?? []) {
  if (limiter.name === 'API_RATE_LIMITER') limiter.simple.limit = 1000;
}
// Production domains otherwise change Wrangler's simulated request hostname.
delete config.account_id;
delete config.routes;
delete config.route;
// Offline tests use the release summary or intercept the browser's API call.
delete config.services;
delete config.configPath;
delete config.userConfigPath;
await mkdir(directory, { recursive: true });
await writeFile(directory + '/wrangler.json', JSON.stringify(config));
const passwordPath = directory + '/admin-password.txt';
const password = await readFile(passwordPath, 'utf8').catch(async (error) => {
  if (error.code !== 'ENOENT') throw error;
  const secret = randomBytes(32).toString('base64url');
  await writeFile(passwordPath, secret, { mode: 0o600, flag: 'wx' });
  return secret;
});
const hash = createHash('sha256').update(password.trim()).digest('hex');
await writeFile(
  directory + '/.dev.vars',
  (await readFile('.dev.vars.example', 'utf8')) +
    '\nADMIN_PASSWORD_SHA256=' +
    hash +
    '\n',
  { mode: 0o600 },
);
const child = spawn(
  process.execPath,
  [
    'node_modules/wrangler/bin/wrangler.js',
    'dev',
    '--config',
    directory + '/wrangler.json',
    '--port',
    isolated ? '8798' : '8797',
    '--inspector-port',
    isolated ? '9338' : '9337',
    ...(isolated
      ? ['--persist-to', await mkdtemp(directory + '/storage-')]
      : []),
    '--local',
  ],
  {
    stdio: 'inherit',
    env: { ...process.env, WRANGLER_WRITE_LOGS: 'false' },
  },
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => child.kill(signal));
child.on('exit', (code) => process.exit(code ?? 1));
