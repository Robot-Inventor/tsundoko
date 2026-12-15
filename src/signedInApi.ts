import { type AuthEnv, requireAuth } from "./authMiddleware";
import { Hono } from "hono";
import type { SecurityEnv } from "./responseHeaders";
import { accountApi } from "./accountApi";
import { bookmarkApi } from "./bookmarkApi";
import { imageApi } from "./imageApi";
import { mcpApi } from "./mcpApi";
import { noStore } from "./lib/noStore";
import { tagApi } from "./tagApi";
import { tokenApi } from "./tokenApi";

const app = new Hono<AuthEnv & SecurityEnv>();

const protectedTrees = [
    "/api/bookmarks",
    "/api/tags",
    "/api/me",
    "/api/passkeys",
    "/api/sessions",
    "/api/tokens"
] as const;

for (const path of protectedTrees) {
    app.use(path, requireAuth, noStore);
    app.use(`${path}/*`, requireAuth, noStore);
}

app.use("/api/thumbnail", requireAuth, noStore);
app.use("/api/favicon", requireAuth, noStore);

app.route("/", bookmarkApi);
app.route("/", tagApi);
app.route("/", tokenApi);
app.route("/", imageApi);
app.route("/", accountApi);
app.route("/", mcpApi);

export { app as signedInApi };
