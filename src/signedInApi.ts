import { type AuthEnv, requireAuth } from "./authMiddleware";
import { Hono } from "hono";
import type { SecurityEnv } from "./responseHeaders";
import { accountApi } from "./accountApi";
import { bookmarkApi } from "./bookmarkApi";
import { imageApi } from "./imageApi";
import { mcpApi } from "./mcpApi";
import { tagApi } from "./tagApi";
import { tokenApi } from "./tokenApi";

const app = new Hono<AuthEnv & SecurityEnv>();

app.use("/api/bookmarks", requireAuth);
app.use("/api/bookmarks/*", requireAuth);
app.use("/api/tags", requireAuth);
app.use("/api/tags/*", requireAuth);
app.use("/api/me", requireAuth);
app.use("/api/me/*", requireAuth);
app.use("/api/passkeys", requireAuth);
app.use("/api/passkeys/*", requireAuth);
app.use("/api/sessions", requireAuth);
app.use("/api/sessions/*", requireAuth);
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

export { app as signedInApi };
