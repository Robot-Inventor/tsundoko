import { type Account, readAccount } from "./lib/account";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { accountPreferencesApi } from "./accountPreferencesApi";
import { apiError } from "./lib/apiError";
import { avatarApi } from "./avatarApi";
import { httpStatus } from "./lib/httpStatus";
import { passkeyApi } from "./passkeyApi";
import { sessionApi } from "./sessionApi";

const accountApi = new Hono<AuthEnv>()
    .get("/api/me", async (context) => {
        context.header("Cache-Control", "no-store");

        const account = await readAccount(context.get("userId"), context.get("sessionStartedAt"));

        if (!account) {
            return context.json(apiError("auth.accountNotFound"), httpStatus.notFound);
        }

        return context.json(account, httpStatus.ok);
    })
    .route("/", accountPreferencesApi)
    .route("/", avatarApi)
    .route("/", passkeyApi)
    .route("/", sessionApi);

type AccountApi = typeof accountApi;

export { type Account, accountApi, type AccountApi };
