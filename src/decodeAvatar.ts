import { RateLimiterRes, createGate } from "./lib/outboundLimit";
import { createRateLimit } from "./lib/rateLimit";
import { renderAvatar } from "./lib/avatarImage";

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
            if (error instanceof RateLimiterRes) {
                return avatarBusy;
            }

            throw error;
        }
    );

export { avatarBusy, avatarRateLimit, decodeAvatar };
