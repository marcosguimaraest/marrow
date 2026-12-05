import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isolatedPort = process.env.MARROW_E2E_PORT;
const port = Number(isolatedPort ?? 1420);
const baseURL = `http://127.0.0.1:${port}`;
// Playwright defaults the web server working directory to the configuration
// directory. Keep it at the repository root so `pnpm dev` runs the real Vite
// server for this checkout after the configuration moved under tests/e2e.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    viewport: { width: 1336, height: 768 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `pnpm dev --host 127.0.0.1 --port ${port}`,
    cwd: repoRoot,
    url: baseURL,
    reuseExistingServer: !process.env.CI && !isolatedPort,
    timeout: 30_000,
  },
});
