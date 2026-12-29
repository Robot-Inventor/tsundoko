import { afterEach, expect, it, vi } from "vitest";
import {
    applyActionToContentSnapshots,
    applyOptimisticAction,
    captureBookmarkContents,
    requestBookmark,
    requestBookmarkUpdate,
    restoreBookmarkContents
} from "./bookmarkClient";
import { QueryClient } from "@tanstack/react-query";
import type { ReaderContent } from "./readerData";
import { bookmark } from "./bookmarkFixture";
import { queryKeys } from "./client";

const unauthorized = 401;
const forbidden = 403;

const readerContent = (id: string, archived: boolean): ReaderContent => ({
    addedAt: "2024-01-01T00:00:00.000Z",
    archived,
    content: null,
    description: null,
    faviconUrl: null,
    id,
    publishedAt: null,
    readingTime: null,
    siteName: "example.com",
    tags: [],
    thumbnailFit: "center",
    thumbnailUrl: null,
    title: id,
    url: `https://example.com/${id}`
});

it("content snapshots keep an earlier successful archive while another action is pending", () => {
    const queryClient = new QueryClient();
    const keyA = queryKeys.bookmarkContent("a");
    const keyB = queryKeys.bookmarkContent("b");

    queryClient.setQueryData(keyA, readerContent("a", false));
    queryClient.setQueryData(keyB, readerContent("b", false));

    const snapshots = captureBookmarkContents(queryClient);

    applyOptimisticAction(queryClient, { bookmark: bookmark("a"), kind: "archive" });
    applyOptimisticAction(queryClient, { bookmark: bookmark("b"), kind: "archive" });

    restoreBookmarkContents(
        queryClient,
        applyActionToContentSnapshots(snapshots, { bookmark: bookmark("a"), kind: "archive" })
    );

    applyOptimisticAction(queryClient, { bookmark: bookmark("b"), kind: "archive" });

    expect(queryClient.getQueryData<ReaderContent>(keyA)?.archived).toBe(true);
    expect(queryClient.getQueryData<ReaderContent>(keyB)?.archived).toBe(true);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it.each([unauthorized, forbidden])(
    "bookmark writes report an auth failure on HTTP %i for creation and editing",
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
