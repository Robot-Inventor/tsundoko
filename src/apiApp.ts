import { apiError, httpStatus } from "./lib/http";
import { Hono } from "hono";
import { authApi } from "./authApi";
import { manifestApi } from "./manifestApi";
import { mcpApi } from "./mcpApi";
import { signedInApi } from "./signedInApi";

const apiApp = new Hono();

apiApp.get("/api/health", (context) => context.json({ ok: true }));
apiApp.route("/", manifestApi);
apiApp.route("/", authApi);
apiApp.route("/", mcpApi);
apiApp.route("/", signedInApi);
apiApp.get("/api/*", (context) => context.json(apiError("notFound"), httpStatus.notFound));

export { apiApp };
