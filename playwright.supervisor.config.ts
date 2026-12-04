import {defineConfig} from '@playwright/test';
const showDemo = process.env.RG_SHOW_DEMO === '1' || process.env.RG_SHOW === '1';

export default defineConfig({
 testDir:'tests', testMatch:process.env.RG_SUP_ENV==='ubuntu'?['supervisor.spec.ts','login-visual.spec.ts']:['supervisor.spec.ts','login-visual.spec.ts','live-interface.spec.ts','local-workflow.spec.ts','ux-audit.spec.ts',...((process.env.RG_LOCAL_TASK||process.env.RG_LOCAL_DATASET)?['local-flight.spec.ts']:[]),...(process.env.RG_LOCAL_DATASET?['local-repair.spec.ts']:[])],expect:{timeout:7000},workers:1,retries:0,timeout:45000,
 use:{channel:'chrome',baseURL: process.env.RG_SUP_ENV==='ubuntu'?'http://localhost:4178':'http://127.0.0.1:4177',trace:'off',screenshot:'off',headless:!showDemo,launchOptions:{slowMo:showDemo?350:0}}
});
