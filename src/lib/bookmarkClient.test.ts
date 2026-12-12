import { afterEach, describe, expect, it, vi } from "vitest";
import { requestBookmark, requestBookmarkUpdate } from "./bookmarkClient";

const unauthorized = 401;
const forbidden = 403;

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("bookmark writes", () => {
    it.each([unauthorized, forbidden])(
        "reports an auth failure on HTTP %i for creation and editing",
        async (status) => {
            vi.stubGlobal("fetch", () => Promise.resolve(new Response(null, { status })));

            const created = await requestBookmark(new URL("https://example.com/article"));
            const updated = await requestBookmarkUpdate({
                id: "bookmark-id",
                tags: [],
                title: "Title"
            });

            expect(created).toEqual({ failure: "auth" });
            expect(updated).toEqual({ failure: "auth" });
        }
    );
});
