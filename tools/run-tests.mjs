import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const options = process.argv.slice(2);
const result = spawnSync(process.execPath, [
  require.resolve('@playwright/test/cli'), 'test',
  ...options.filter(option => !['--studio', '--demo'].includes(option))
], {
  stdio: 'inherit',
  env: {
    ...process.env,
    RG_SHOW: options.includes('--demo') ? '1' : '0',
    RG_STUDIO_E2E: options.includes('--studio') ? '1' : '0'
  }
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
