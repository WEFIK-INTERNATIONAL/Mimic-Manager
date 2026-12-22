# ADR-0020: The Vercel site is the plugin's website, with a live demo

- **Status:** APPROVED (requested by the owner, 2026-12-22)
- **Date:** 2026-12-22
- **Context:** `mimic-manager.vercel.app` deploys from `main`. It showed the dashboard prototype to the public: an invented store with invented results. Its API answered every address with error 500.
- **Decision:**
  1. `apps/pwa` serves one static page about the plugin, built from real captures.
  2. The live demo runs the real plugin in WordPress Playground, in the visitor's browser. It loads only when asked for. `pnpm plugin:build` copies the ZIP it installs to `apps/pwa/public/demo/`.
  3. The dashboard prototype moves to `apps/pwa/src/dashboard`. It stays type-checked but is not published. Its old addresses lead to the home page.
  4. `vercel.json` no longer deploys the API.
- **Alternatives Considered:** Keeping the dashboard at another address (it would still show invented data as real). A video (cannot be tried).
- **Consequences:** Playground cannot request its own pages, so the demo cannot show the automatic undo. The page says so and shows a capture from a real server.
- **Verification:** `pnpm --filter @mimic-manager/pwa build`, and a browser check that starts the demo and uses the plugin in it.
