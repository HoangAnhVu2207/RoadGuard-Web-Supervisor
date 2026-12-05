import {defineConfig} from '@playwright/test';
const demo=process.env.RG_SHOW==='1',live=process.env.RG_STUDIO_E2E==='1';
const mockPort=process.env.RG_MOCK_PORT || '4176';
const mockOrigin='http://127.0.0.1:'+mockPort;
export default defineConfig({
 testDir:'./tests',testMatch:live?'studio.spec.ts':'preview.spec.ts',retries:0,
 timeout:live?45*60_000:45_000,workers:live||demo?1:3,
 use:{channel:'chrome',headless:!demo,launchOptions:{slowMo:demo?600:0},viewport:{width:1440,height:900},baseURL:live?'https://localhost:8743':mockOrigin,screenshot:live?'off':'only-on-failure',trace:'off'},
 webServer:live?undefined:{command:'npm run preview -- --host 127.0.0.1 --port '+mockPort+' --strictPort',url:mockOrigin,reuseExistingServer:!process.env.RG_MOCK_PORT},
});
