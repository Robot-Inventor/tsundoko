import type { Context, MiddlewareHandler } from "hono";
import { isSharePath, isTrustedShareLaunch, shareLaunchMetaName, trustedShareLaunchContent } from "./lib/share";
import type { SecurityEnv } from "./responseHeaders";
import { httpStatus } from "./lib/http";
import { readFile } from "node:fs/promises";
import { serveStatic } from "@hono/bun";

const serveAppAssets = serveStatic({ root: "./dist" });

const serveAppHtml = async (context: Context<SecurityEnv>): Promise<Response> => {
    const html = await readFile("dist/index.html", "utf8");
    const meta = `<meta name="csp-nonce" content="${context.get("cspNonce")}" />${
        context.get("trustedShareLaunch")
            ? `<meta name="${shareLaunchMetaName}" content="${trustedShareLaunchContent}" />`
            : ""
    }`;

    return context.newResponse(
        html.replace(/<head(?:\s[^>]*)?>/u, (head) => `${head}${meta}`),
        {
            headers: {
                "cache-control": "no-store",
                "content-type": "text/html; charset=utf-8"
            }
        }
    );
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

export { serveAppAssets, serveAppHtml, serveShareGate };
