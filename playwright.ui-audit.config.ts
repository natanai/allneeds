import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  testDir: './tests/ui-audit',
  outputDir: 'test-results/ui-route-audit',
  timeout: 20 * 60 * 1000,
  retries: 0,
});
