import type { Context, MiddlewareHandler } from "hono";
import { randomBytes } from "node:crypto";

interface SecurityEnv {
    Variables: {
        cspNonce: string;
    };
}

const nonceBytes = 16;

const contentSecurityPolicy = (nonce: string): string =>
    [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",
        "img-src 'self' data: https:",
        // Reader view embeds the official X post and YouTube privacy-enhanced players.
        "frame-src 'self' https://platform.twitter.com https://platform.x.com https://www.youtube-nocookie.com",
        `style-src 'self' 'nonce-${nonce}'`,
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "object-src 'none'"
    ].join("; ");

const strictTransportSecurity = "max-age=31536000";

const isHttpsRequest = (context: Context): boolean =>
    context.req.header("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() === "https";

const responseHeaders: MiddlewareHandler<SecurityEnv> = async (context, next) => {
    const nonce = randomBytes(nonceBytes).toString("base64");

    context.set("cspNonce", nonce);

    await next();

    context.header("accept-ch", "Sec-CH-Prefers-Color-Scheme");
    context.header("content-security-policy", contentSecurityPolicy(nonce));
    context.header("x-content-type-options", "nosniff");
    context.header("referrer-policy", "no-referrer");

    if (isHttpsRequest(context)) {
        context.header("strict-transport-security", strictTransportSecurity);
    }
};

export { type SecurityEnv, responseHeaders };
