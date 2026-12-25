import { expect, it, vi } from "vitest";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { httpStatus } from "./lib/http";

const bookmarkId = "00000000-0000-4000-8000-000000000000";

const { bytes, fetchValidImage, getBookmarkImageUrls } = vi.hoisted(() => {
    const proxiedBytes = new Uint8Array(Buffer.from("not an image"));

    return {
        bytes: proxiedBytes,
        fetchValidImage: vi.fn((url: string) =>
            Promise.resolve(
                url.startsWith("https://www.google.com/s2/favicons")
                    ? {
                          bytes: proxiedBytes,
                          mediaType: "image/png"
                      }
                    : null
            )
        ),
        getBookmarkImageUrls: vi.fn(() =>
            Promise.resolve({
                faviconUrl: "https://favicon-fallback.example/favicon.png",
                thumbnailUrl: null,
                url: "https://favicon-fallback.example/page"
            })
        )
    };
});

vi.mock("./lib/imageCache", async (importOriginal) => ({ ...(await importOriginal()), fetchValidImage }));

vi.mock("./db/bookmarks", () => ({ getBookmarkImageUrls }));

const { imageApi } = await import("./imageApi");

it("serves Google's favicon when the page favicon cannot fill the cache", async () => {
    const app = new Hono<AuthEnv>()
        .use("*", async (context, next) => {
            context.set("userId", "test-user");

            return next();
        })
        .route("/", imageApi);

    const response = await app.request(`/api/favicon?id=${bookmarkId}`);

    expect(response.status).toBe(httpStatus.ok);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
});
