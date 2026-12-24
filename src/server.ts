import { type SecurityEnv, responseHeaders } from "./responseHeaders";
import { apiError, httpStatus } from "./lib/http";
import { serveAppAssets, serveAppHtml, serveShareGate } from "./spaStatic";
import { Hono } from "hono";
import { apiPort } from "./apiPort";
import { authApi } from "./authApi";
import { manifestApi } from "./manifestApi";
import { mcpApi } from "./mcpApi";
import { signedInApi } from "./signedInApi";

const isProduction = process.env["NODE_ENV"] === "production";

if (isProduction) {
    const { runMigrations } = await import("./db/migrate");

    await runMigrations();

    const { backfillReadingTimes } = await import("./db/backfill");

    await backfillReadingTimes();
}

const app = new Hono<SecurityEnv>();

app.use("*", responseHeaders);

app.use("*", serveShareGate);

app.get("/api/health", (context) => context.json({ ok: true }));
app.route("/", manifestApi);
app.route("/", authApi);
app.route("/", mcpApi);

app.route("/", signedInApi);

app.get("/api/*", (context) => context.json(apiError("notFound"), httpStatus.notFound));

app.get("/", serveAppHtml);
app.get("/index.html", serveAppHtml);
app.get("*", serveAppAssets);
app.get("*", serveAppHtml);

export default {
    fetch: app.fetch,
    hostname: isProduction ? "0.0.0.0" : "127.0.0.1",
    port: apiPort
};
