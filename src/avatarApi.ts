import { avatarBusy, avatarRateLimit, decodeAvatar } from "./decodeAvatar";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { bodyLimit } from "hono/body-limit";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { httpStatus } from "./lib/httpStatus";
import { isAvatarType } from "./lib/avatarImage";
import { user } from "./db/auth-schema";

const maxAvatarBytes = 5_242_880;
const avatarApi = new Hono<AuthEnv>()
    .post(
        "/api/me/avatar",
        avatarRateLimit,
        bodyLimit({
            maxSize: maxAvatarBytes,
            onError: (context) => context.json(apiError("auth.avatarTooLarge"), httpStatus.payloadTooLarge)
        }),
        async (context) => {
            const contentType = context.req.header("content-type") ?? "";

            if (!isAvatarType(contentType)) {
                return context.json(apiError("auth.invalidAvatarType"), httpStatus.unsupportedMediaType);
            }

            const bytes = new Uint8Array(await context.req.arrayBuffer());

            const avatarUrl = await decodeAvatar(context.get("userId"), bytes);

            if (avatarUrl === avatarBusy) {
                context.header("Retry-After", "1");

                return context.json(apiError("rateLimit"), httpStatus.tooManyRequests);
            }

            if (!avatarUrl) {
                return context.json(apiError("auth.avatarReadFailed"), httpStatus.badRequest);
            }

            await db
                .update(user)
                .set({ image: avatarUrl })
                .where(eq(user.id, context.get("userId")));

            return context.body(null, httpStatus.noContent);
        }
    )
    .delete("/api/me/avatar", avatarRateLimit, async (context) => {
        await db
            .update(user)
            .set({ image: null })
            .where(eq(user.id, context.get("userId")));

        return context.body(null, httpStatus.noContent);
    });

export { avatarApi };
