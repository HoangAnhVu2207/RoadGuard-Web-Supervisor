import {defineConfig} from '@playwright/test';
import {testProfile} from './tools/test-profile.mjs';

const showDemo = process.env.RG_SHOW_DEMO === '1' || process.env.RG_SHOW === '1';
const standard = ['supervisor.spec.ts', 'login-visual.spec.ts', 'desktop-24inch.spec.ts', 'supervisor-v2.spec.ts'];
const workflow = [
  ...((process.env.RG_LOCAL_TASK || process.env.RG_LOCAL_DATASET) ? ['local-flight.spec.ts'] : []),
  ...(process.env.RG_LOCAL_DATASET ? ['local-repair.spec.ts'] : []),
];
const docker = [
  ...standard,
  'live-interface.spec.ts',
  'analysis-states.spec.ts',
  'case-personnel.spec.ts',
  'coverage.spec.ts',
  'agenda-inbox.spec.ts',
  'fast-track-repair.spec.ts',
  'project-lifecycle.spec.ts',
  'reports.spec.ts',
  'ux-audit.spec.ts',
  'local-workflow.spec.ts',
  ...workflow,
];
const ubuntu = [
  'login-visual.spec.ts',
  'desktop-24inch.spec.ts',
  'supervisor-v2.spec.ts',
  'ubuntu-read.spec.ts',
  ...(testProfile.name === 'ubuntu-demo' && process.env.RG_UBUNTU_CREATE_PROJECT === '1' ? ['local-workflow.spec.ts'] : []),
  ...(testProfile.name === 'ubuntu-demo' ? workflow : []),
];

export default defineConfig({
  testDir: 'tests',
  testMatch: testProfile.environment === 'docker' ? docker : ubuntu,
  outputDir: 'test-results/' + testProfile.name,
  expect: {timeout: 7000},
  workers: 1,
  retries: 0,
  timeout: 45000,
  use: {
    channel: 'chrome',
    baseURL: testProfile.supOrigin,
    trace: 'off',
    screenshot: 'off',
    headless: !showDemo,
    launchOptions: {slowMo: showDemo ? 350 : 0},
  },
});
