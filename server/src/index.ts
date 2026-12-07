import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { ErrorResponse } from "@benchmarker/shared";
import { UserFacingError } from "./errors";
import { t } from "./i18n";
import { SCREEN_SERVICES } from "./benchmark";
import { authCallbackRoute } from "./routes/authCallback";
import { imagesRoute } from "./routes/images";
import { planRoute } from "./routes/plan";
import { searchRoute } from "./routes/search";
import { settingsRoute } from "./routes/settings";
import { summaryRoute } from "./routes/summary";

// Keys are read from server/.env (the file is not in git)
try {
  process.loadEnvFile(".env");
} catch {
  console.warn("server/.env not found. Copy .env.example to .env and add your key.");
}

const PORT = 3001;
for (const service of SCREEN_SERVICES) service.configure(PORT);

const app = new Hono();

// Requests from the Figma plugin come with origin "null"
app.use("*", cors({ origin: "null" }));

app.get("/health", (c) => c.json({ ok: true }));
app.route("/", settingsRoute);
app.route("/", planRoute);
app.route("/", searchRoute);
app.route("/", imagesRoute);
app.route("/", summaryRoute);
app.route("/", authCallbackRoute(SCREEN_SERVICES));

app.onError((error, c) => {
  if (error instanceof UserFacingError) {
    return c.json<ErrorResponse>({ error: error.message, authUrl: error.authUrl }, error.status);
  }
  console.error(error);
  return c.json<ErrorResponse>(
    { error: t.internalError },
    500,
  );
});

// This computer only: the server isn't reachable from the local network, nobody else can spend your key
serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" }, () => {
  console.log(`Benchmarker server is running: http://localhost:${PORT}`);
});
