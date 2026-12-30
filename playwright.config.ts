import { defineConfig, devices } from '@playwright/test';
import { API_URL, STUDENT_KEY, TEACHER_KEY, WEB_URL } from './e2e/settings.ts';

const local = { reuseExistingServer: false, gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 } } as const;

export default defineConfig({
  testDir: 'e2e',
  // One worker: every test shares the API's per-IP rate limit.
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    // Traces would store the (synthetic) key and tokens; screenshots do not.
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [{
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      // Full Chromium: the default headless shell does not support camera and microphone capture.
      channel: 'chromium',
      launchOptions: { args: [
        // Never touch real devices; every permission request is denied.
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream=deny',
        // No external host resolves, including from workers.
        '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
      ] },
    },
  }],
  webServer: [
    {
      ...local, name: 'api', command: 'node apps/api/src/index.ts', url: `${API_URL}/health`,
      env: {
        HOST: '127.0.0.1', PORT: new URL(API_URL).port, APP_ORIGIN: WEB_URL,
        POC_ENABLED: 'true', POC_ROOM: 'lesora-poc', POC_TEACHER_KEY: TEACHER_KEY, POC_STUDENT_KEY: STUDENT_KEY,
        // Closed local port: joining always fails without contacting a provider. Zoom stays unconfigured.
        LIVEKIT_URL: 'wss://127.0.0.1:9', LIVEKIT_API_KEY: 'e2e-key', LIVEKIT_API_SECRET: 'e2e-only-'.repeat(5),
        ZOOM_VIDEO_SDK_KEY: '', ZOOM_VIDEO_SDK_SECRET: '',
      },
    },
    {
      // The API address is fixed at build time, so the tested app is built here.
      ...local, name: 'web', url: WEB_URL, timeout: 120_000,
      command: `node node_modules/next/dist/bin/next build apps/web && exec node node_modules/next/dist/bin/next start apps/web --hostname 127.0.0.1 --port ${new URL(WEB_URL).port}`,
      env: { API_INTERNAL_URL: API_URL, ZOOM_COEP: 'off' },
    },
  ],
});
