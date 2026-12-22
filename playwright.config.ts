import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const MOCK_PORT = 54399;
// The E2E suite runs against a production build wired to tests/helpers/mock-supabase.mjs,
// so it needs no Supabase account. (Database logic is tested separately: npm run test:db.)
const env = {
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-anon-key-not-a-real-key-000000",
  SUPABASE_SERVICE_ROLE_KEY: "e2e-service-key-not-a-real-key-0000",
  NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
  ADMIN_LOGIN_EMAIL: "admin@example.test",
  MOCK_PORT: String(MOCK_PORT),
};

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure",
    // Optional: use an already-installed Chromium (e.g. PW_CHROMIUM_PATH=/usr/bin/chromium). Default: `npx playwright install chromium`.
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  webServer: [
    { command: "node tests/helpers/mock-supabase.mjs", url: `http://127.0.0.1:${MOCK_PORT}/rest/v1/categories`, env, reuseExistingServer: true, timeout: 20_000 },
    { command: `npm run build && npx next start -p ${PORT}`, url: `http://localhost:${PORT}/en/about`, env, reuseExistingServer: true, timeout: 300_000 },
  ],
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, grepInvert: /@mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
});
