import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  testDir: './tests/ui-audit',
  outputDir: 'test-results/ui-route-audit',
  timeout: 20 * 60 * 1000,
  retries: 0,
  projects: process.env.ALLNEEDS_UI_AUDIT_BROWSER === 'webkit' ? [{ name: 'desktop-webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 900 } } }] : base.projects,
});
