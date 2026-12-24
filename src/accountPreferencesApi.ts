import { apiError, httpStatus, requestBodyLimit } from "./lib/http";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { parseAccountPreferences } from "./accountPreferences";
import { user } from "./db/auth-schema";

const accountPreferencesApi = new Hono<AuthEnv>().patch(
    "/api/me",
    requestBodyLimit("auth.tooLong"),
    async (context) => {
        const body: unknown = await context.req.json().catch(() => null);
        const parsed = parseAccountPreferences(body);

        if ("error" in parsed) return context.json(apiError(parsed.error), httpStatus.badRequest);

        if (Object.keys(parsed.value).length) {
            await db
                .update(user)
                .set(parsed.value)
                .where(eq(user.id, context.get("userId")));
        }

        return context.body(null, httpStatus.noContent);
    }
);

export { accountPreferencesApi };
