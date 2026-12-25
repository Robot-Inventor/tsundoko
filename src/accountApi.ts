import { type Account, readAccount } from "./lib/account";
import { apiError, httpStatus } from "./lib/http";
import { passkeyApi, sessionApi } from "./sessionApi";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { accountPreferencesApi } from "./accountPreferencesApi";
import { avatarApi } from "./avatarApi";

const accountApi = new Hono<AuthEnv>()
    .get("/api/me", async (context) => {
        const account = await readAccount(context.get("userId"), context.get("sessionStartedAt"));

        return account
            ? context.json(account, httpStatus.ok)
            : context.json(apiError("auth.accountNotFound"), httpStatus.notFound);
    })
    .route("/", accountPreferencesApi)
    .route("/", avatarApi)
    .route("/", passkeyApi)
    .route("/", sessionApi);

type AccountApi = typeof accountApi;

export { type Account, type AccountApi, accountApi };
