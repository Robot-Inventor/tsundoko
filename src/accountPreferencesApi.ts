import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { httpStatus } from "./lib/httpStatus";
import { parseAccountPreferences } from "./accountPreferences";
import { requestBodyLimit } from "./lib/requestBodyLimit";
import { user } from "./db/auth-schema";

const accountPreferencesApi = new Hono<AuthEnv>().patch(
    "/api/me",
    requestBodyLimit("auth.tooLong"),
    async (context) => {
        context.header("Cache-Control", "no-store");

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
