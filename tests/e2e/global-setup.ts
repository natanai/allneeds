import type { FullConfig } from '@playwright/test';
import { preview } from 'vite';

export default async function startProductionPreview(config: FullConfig) {
  const url = new URL(config.projects[0]!.use.baseURL!);
  const server = await preview({
    build: { outDir: process.env.ALLNEEDS_TEST_DIST ?? 'dist' },
    preview: { host: url.hostname, port: Number(url.port), strictPort: true },
  });
  return () => server.close();
}
