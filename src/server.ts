// oxlint-disable import/max-dependencies -- This file is the composition root that wires every API module together.
import { type AuthEnv, requireAuth } from "./authMiddleware";
import { type SecurityEnv, responseHeaders } from "./responseHeaders";
import { serveAppAssets, serveAppHtml, serveShareGate } from "./spaStatic";
import { Hono } from "hono";
import { accountApi } from "./accountApi";
import { apiError } from "./lib/apiError";
import { apiPort } from "./apiPort";
import { authApi } from "./authApi";
import { bookmarkApi } from "./bookmarkApi";
import { httpStatus } from "./lib/httpStatus";
import { imageApi } from "./imageApi";
import { manifestApi } from "./manifestApi";
import { mcpApi } from "./mcpApi";
import { tagApi } from "./tagApi";
import { tokenApi } from "./tokenApi";

const isProduction = process.env["NODE_ENV"] === "production";

if (isProduction) {
    const { runMigrations } = await import("./db/migrate");

    await runMigrations();

    // マイグレーション直後に、コンテンツがあるのに読了時間が未計算の行を埋める。未計算の行だけを対象にするので冪等。
    const { backfillReadingTimes } = await import("./db/backfillReadingTimes");

    await backfillReadingTimes();
}

const app = new Hono<AuthEnv & SecurityEnv>();

app.use("*", responseHeaders);

app.use("*", serveShareGate);

app.get("/api/health", (context) => context.json({ ok: true }));
app.route("/", manifestApi);
app.route("/", authApi);

app.use("/api/bookmarks", requireAuth);
app.use("/api/bookmarks/*", requireAuth);
app.use("/api/tags", requireAuth);
app.use("/api/tags/*", requireAuth);
app.use("/api/me", requireAuth);
app.use("/api/me/*", requireAuth);
app.use("/api/passkeys", requireAuth);
app.use("/api/passkeys/*", requireAuth);
app.use("/api/tokens", requireAuth);
app.use("/api/tokens/*", requireAuth);
app.use("/api/thumbnail", requireAuth);
app.use("/api/favicon", requireAuth);
app.route("/", bookmarkApi);
app.route("/", tagApi);
app.route("/", tokenApi);
app.route("/", imageApi);
app.route("/", accountApi);
app.route("/", mcpApi);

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
