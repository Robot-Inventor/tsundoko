import type { MiddlewareHandler } from "hono";
import { randomBytes } from "node:crypto";

interface SecurityEnv {
    Variables: {
        cspNonce: string;
        trustedShareLaunch?: boolean;
    };
}

const nonceBytes = 16;

const responseHeaders: MiddlewareHandler<SecurityEnv> = async (context, next) => {
    const nonce = randomBytes(nonceBytes).toString("base64");

    context.set("cspNonce", nonce);

    await next();

    context.header("accept-ch", "Sec-CH-Prefers-Color-Scheme");
    context.header(
        "content-security-policy",
        [
            "default-src 'self'",
            `script-src 'self' 'nonce-${nonce}' 'wasm-unsafe-eval'`,
            "img-src 'self' data: https:",
            "frame-src 'self' https://platform.twitter.com https://platform.x.com https://www.youtube-nocookie.com",
            `style-src 'self' 'nonce-${nonce}'`,
            "style-src-attr 'unsafe-inline'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "object-src 'none'"
        ].join("; ")
    );

    context.header("x-content-type-options", "nosniff");
    context.header("referrer-policy", "no-referrer");

    if (context.req.header("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() === "https") {
        context.header("strict-transport-security", "max-age=31536000");
    }
};

export { type SecurityEnv, responseHeaders };
