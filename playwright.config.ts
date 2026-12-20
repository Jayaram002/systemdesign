import { defineConfig, devices } from '@playwright/test';
const baseURL=process.env.TEST_BASE_URL||'http://127.0.0.1:3100';
export default defineConfig({
 testDir:'./e2e', timeout:60000, workers:1,
 use:{baseURL,trace:'retain-on-failure',launchOptions:{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
 ...(process.env.TEST_BASE_URL?{}:{webServer:{command:'npm run dev -- --hostname 127.0.0.1 --port 3100',url:baseURL,timeout:120000,reuseExistingServer:true}})
});
