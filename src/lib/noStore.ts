import type { MiddlewareHandler } from "hono";

const noStore: MiddlewareHandler = async (context, next) => {
    context.header("Cache-Control", "no-store");

    await next();
};

export { noStore };
