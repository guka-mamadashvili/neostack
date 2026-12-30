import {defineConfig,devices} from '@playwright/test';
import {config} from 'dotenv';

config({path:'.env.local',quiet:true});
export default defineConfig({
  testDir:'./tests/e2e',workers:1,timeout:120000,expect:{timeout:15000},
  outputDir:'test-results/playwright',
  use:{baseURL:process.env.TEST_BASE_URL || 'http://localhost:3000',trace:'retain-on-failure',screenshot:'only-on-failure',...devices['Desktop Chrome'],viewport:{width:1440,height:1000}},
  webServer:process.env.TEST_BASE_URL?undefined:{command:'pnpm dev',url:'http://localhost:3000/en',reuseExistingServer:true,timeout:120000},
});
