import { describe, expect, it } from "vitest";
import { httpStatus, noStore, orThrow } from "./lib/http";
import { HTTPException } from "hono/http-exception";
import { Hono } from "hono";

const buildApp = (): Hono => {
    const app = new Hono();

    app.use("*", noStore);
    app.get("/ok", (context) => context.text("ok"));
    app.get("/fail", async () => {
        await orThrow("bookmark.loadFailed", () => Promise.reject(new Error("failure")));

        return new Response(null);
    });

    app.get("/missing", () => {
        throw new HTTPException(httpStatus.notFound, { message: "missing" });
    });

    return app;
};

describe("route error handling", () => {
    it("adds no-store to responses and converts a failed action to the JSON error body", async () => {
        const app = buildApp();
        const ok = await app.request("/ok");

        const failed = await app.request("/fail");

        expect(ok.headers.get("cache-control")).toBe("no-store");
        expect(failed.status).toBe(httpStatus.internalServerError);
        expect(failed.headers.get("cache-control")).toBe("no-store");
        expect(await failed.json()).toMatchObject({
            error: {
                code: "bookmark.loadFailed"
            }
        });
    });

    it("preserves HTTPException responses", async () => {
        const response = await buildApp().request("/missing");

        expect(response.status).toBe(httpStatus.notFound);
    });
});
