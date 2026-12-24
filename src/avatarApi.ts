import { RateLimiterRes, createGate, createRateLimit } from "./lib/serverNetwork";
import { apiError, httpStatus } from "./lib/http";
import { isAvatarType, renderAvatar } from "./lib/imageCache";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { user } from "./db/auth-schema";

const maxConcurrentAvatarDecodes = 2;
const maxConcurrentAvatarDecodesPerUser = 1;

const runAvatarDecode = createGate(maxConcurrentAvatarDecodes, maxConcurrentAvatarDecodesPerUser);
const avatarRequestLimit = 10;
const avatarRateLimit = createRateLimit({ limit: avatarRequestLimit });
const avatarBusy = Symbol("avatarBusy");

const decodeAvatar = async (
    userId: string,
    bytes: Uint8Array<ArrayBuffer>
): Promise<string | null | typeof avatarBusy> =>
    await runAvatarDecode(userId, () => renderAvatar(bytes).catch(() => null)).catch(
        (error: unknown): string | null | typeof avatarBusy => {
            if (error instanceof RateLimiterRes) return avatarBusy;

            throw error;
        }
    );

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

            if (!avatarUrl) return context.json(apiError("auth.avatarReadFailed"), httpStatus.badRequest);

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
