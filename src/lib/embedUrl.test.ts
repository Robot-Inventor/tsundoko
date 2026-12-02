import { describe, expect, it } from "vitest";
import { embedFromUrl, isXPostUrl } from "./embedUrl";

describe("embedFromUrl", () => {
    it("detects an X post URL and extracts the tweet ID", () => {
        expect(embedFromUrl("https://x.com/user/status/1234567890123456789")).toEqual({
            kind: "xPost",
            tweetId: "1234567890123456789"
        });
    });

    it("extracts the video ID from a YouTube watch URL on any YouTube host", () => {
        const urls = [
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
            "https://music.youtube.com/watch?v=dQw4w9WgXcQ"
        ] as const;

        for (const url of urls) {
            expect(embedFromUrl(url)).toEqual({ kind: "youtube", videoId: "dQw4w9WgXcQ" });
        }
    });

    it("extracts the video ID from a youtu.be short link", () => {
        expect(embedFromUrl("https://youtu.be/dQw4w9WgXcQ?si=share-id")).toEqual({
            kind: "youtube",
            videoId: "dQw4w9WgXcQ"
        });
    });

    it("extracts the video ID from shorts, live, and embed path forms", () => {
        const urls = [
            "https://www.youtube.com/shorts/abcdefghijk",
            "https://youtube.com/live/abcdefghijk",
            "https://www.youtube.com/embed/abcdefghijk"
        ] as const;

        for (const url of urls) {
            expect(embedFromUrl(url)).toEqual({ kind: "youtube", videoId: "abcdefghijk" });
        }
    });

    it("detects an X post behind the /i/web/ indirection", () => {
        expect(embedFromUrl("https://x.com/i/web/status/42")).toEqual({ kind: "xPost", tweetId: "42" });
    });

    it.each([
        ["https://x.com/user/status/following"],
        ["https://notyoutube.com/watch?v=dQw4w9WgXcQ"],
        ["https://www.youtube.com/playlist?list=dQw4w9WgXcQ"],
        ["https://www.youtube.com/watch?v=tooshort"],
        ["https://youtu.be/"],
        ["https://youtu.be/dQw4w9WgXcQdQw4w9WgXcQ"],
        ["not a url"],
        ["https://example.com/article"]
    ])("returns null for %s", (url) => {
        expect(embedFromUrl(url)).toBeNull();
    });
});

describe("isXPostUrl", () => {
    it("accepts every X host with a status path", () => {
        const urls = [
            "https://x.com/user/status/123",
            "https://mobile.x.com/user/status/123",
            "https://twitter.com/user/status/123",
            "https://mobile.twitter.com/user/status/123"
        ] as const;

        for (const url of urls) {
            expect(isXPostUrl(url)).toBe(true);
        }
    });

    it("rejects X hosts without a status path and other sites", () => {
        const urls = ["https://x.com/user", "https://example.com/user/status/123"] as const;

        for (const url of urls) {
            expect(isXPostUrl(url)).toBe(false);
        }
    });
});
