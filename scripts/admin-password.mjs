import { randomBytes, createHash } from 'node:crypto';
import console from 'node:console';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

// Use a new high-entropy credential on every rotation. Never print it or pass
// it as a command-line argument. Only the digest goes to the Worker.
const install = process.argv.includes('--production');
if (!install && !process.argv.includes('--dry-run')) {
  console.error(
    'Use --production to rotate the live password or --dry-run to test locally.',
  );
  process.exit(1);
}
const directory = resolve('.wrangler/private');
await mkdir(directory, { recursive: true, mode: 0o700 });
const path = resolve(
  directory,
  `${install ? 'admin' : 'test'}-${Date.now()}.txt`,
);
const password = randomBytes(32).toString('base64url');
await writeFile(path, password, { flag: 'wx', mode: 0o600 });
console.log('Private password file', path);
if (install) {
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/wrangler/bin/wrangler.js',
      'secret',
      'put',
      'ADMIN_PASSWORD_SHA256',
      '--name',
      'rc-general-contracting',
      '--profile',
      'rcgcinc',
    ],
    {
      input: createHash('sha256').update(password).digest('hex'),
      stdio: ['pipe', 'inherit', 'inherit'],
      env: { ...process.env, WRANGLER_WRITE_LOGS: 'false' },
    },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} else {
  console.log('Dry run complete. Cloudflare was unchanged.');
}
