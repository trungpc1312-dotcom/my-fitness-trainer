const { defineConfig, devices } = require('@playwright/test');
const PORT = Number(process.env.PW_PORT || 4173);
const local = !process.env.CI;
const chromeExe = local ? { executablePath: process.env.PW_CHROME || '/usr/bin/google-chrome' } : {};
module.exports = defineConfig({
  testDir: 'tests',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure', serviceWorkers: 'block' },
  webServer: { command: `npx http-server -p ${PORT} -c-1 -s .`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: 'phone-360', use: { ...devices['Pixel 5'], viewport: { width: 360, height: 780 }, launchOptions: { ...chromeExe, args: ['--no-sandbox'] } } },
    { name: 'phone-390', use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 }, launchOptions: { ...chromeExe, args: ['--no-sandbox'] } } },
    ...(local ? [] : [{ name: 'iphone-safari', use: { ...devices['iPhone 13'] } }]),
  ],
});
