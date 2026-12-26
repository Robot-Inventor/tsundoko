import { describe, expect, it, vi } from "vitest";
import { buildPostLinks } from "./xPostCards";
import { loadXeet } from "@xeet/core/node";

const publicFetch = vi.hoisted(() =>
    vi.fn((input: URL) => {
        if (input.href.includes("broken")) {
            return Promise.resolve({ response: new Response("", { status: 404 }), url: input });
        }

        const isRobots = input.pathname.endsWith("/robots.txt");
        const body = isRobots
            ? "User-agent: *\nAllow: /"
            : '<meta name="twitter:card" content="summary"><meta property="og:title" content="Good page">';

        const contentType = isRobots ? "text/plain" : "text/html; charset=utf-8";

        const response = new Response(body, {
            headers: {
                "content-type": contentType
            },
            status: 200
        });

        return Promise.resolve({ response, url: input });
    })
);

vi.mock("./publicFetch", () => ({ publicFetch }));

describe("buildPostLinks", () => {
    it("keeps resolvable links and skips failed ones", async () => {
        const xeet = await loadXeet();
        const links = await buildPostLinks(xeet, "see https://example.com/good and https://example.com/broken");

        expect(Object.keys(links ?? {})).toEqual(["https://example.com/good"]);
        expect(links?.["https://example.com/good"]?.title).toBe("Good page");
        expect(links?.["https://example.com/good"]?.card).toBe("summary");
    });

    it("returns null for a text without links", async () => {
        const xeet = await loadXeet();
        const links = await buildPostLinks(xeet, "no links here");

        expect(links).toBeNull();
    });
});
