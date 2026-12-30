import type { Context, MiddlewareHandler } from "hono";
import { isSharePath, isTrustedShareLaunch } from "./lib/share";
import type { SecurityEnv } from "./responseHeaders";
import { httpStatus } from "./lib/http";
import { serveStatic } from "@hono/bun";

interface StartHandler {
    fetch: (
        request: Request,
        options: {
            context: {
                nonce: string;
                trustedShareLaunch: boolean;
            };
        }
    ) => Response | Promise<Response>;
}

const serveAppAssets = serveStatic({ root: "./dist/client" });

const serveStartApp =
    (handler: StartHandler) =>
    async (context: Context<SecurityEnv>): Promise<Response> => {
        const response = await handler.fetch(context.req.raw, {
            context: {
                nonce: context.get("cspNonce"),
                trustedShareLaunch: context.get("trustedShareLaunch") ?? false
            }
        });

        const headers = new Headers(response.headers);

        headers.set("cache-control", "no-store");

        const proxied = new Response(response.body, {
            headers,
            status: response.status,
            statusText: response.statusText
        });

        return context.newResponse(proxied.body, proxied);
    };

const serveShareGate: MiddlewareHandler<SecurityEnv> = async (context, next) => {
    if (!isSharePath(context.req.path)) {
        await next();

        return;
    }

    const target = new URL(context.req.url);
    const marked = target.searchParams.get("confirm") === "1";
    const trusted = !marked && isTrustedShareLaunch(context.req.path, context.req.header("sec-fetch-site"));

    context.set("trustedShareLaunch", trusted);
    context.header("vary", "Sec-Fetch-Site");

    if (trusted || marked) {
        await next();

        return;
    }

    target.searchParams.set("confirm", "1");

    return context.redirect(`${target.pathname}${target.search}`, httpStatus.found);
};

export { type StartHandler, serveAppAssets, serveShareGate, serveStartApp };
