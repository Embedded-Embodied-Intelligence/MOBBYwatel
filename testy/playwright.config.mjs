// Testy e2e prototypu. Serwer statyczny startuje z katalogu repo, prototyp jest w podkatalogu /prototyp/.
import { defineConfig } from '@playwright/test';

const PORT = 8811;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 4,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}/prototyp/`,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw'
  },
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1`,
    cwd: '..',
    url: `http://127.0.0.1:${PORT}/prototyp/`,
    reuseExistingServer: true
  }
});
