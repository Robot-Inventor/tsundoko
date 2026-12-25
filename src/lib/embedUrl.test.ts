import { embedFromUrl, isXPostUrl } from "./bookmark";
import { expect, it } from "vitest";

it.each([
    ["https://x.com/user/status/1234567890123456789", "xPost", "1234567890123456789"],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=42s", "youtube", "dQw4w9WgXcQ"],
    ["https://music.youtube.com/watch?v=dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ?si=share-id", "youtube", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/abcdefghijk", "youtube", "abcdefghijk"],
    ["https://youtube.com/live/abcdefghijk", "youtube", "abcdefghijk"],
    ["https://www.youtube.com/embed/abcdefghijk", "youtube", "abcdefghijk"],
    ["https://x.com/i/web/status/42", "xPost", "42"]
])("embedFromUrl extracts %s as %s", (url, kind, id) => {
    const expected =
        kind === "xPost"
            ? {
                  kind,
                  tweetId: id
              }
            : {
                  kind,
                  videoId: id
              };

    expect(embedFromUrl(url)).toEqual(expected);
});

it.each([
    "https://x.com/user/status/following",
    "https://notyoutube.com/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com/playlist?list=dQw4w9WgXcQ",
    "https://www.youtube.com/watch?v=tooshort",
    "https://youtu.be/",
    "https://youtu.be/dQw4w9WgXcQdQw4w9WgXcQ",
    "not a url",
    "https://example.com/article"
])("embedFromUrl returns null for %s", (url) => {
    expect(embedFromUrl(url)).toBeNull();
});

it.each([
    ["https://x.com/user/status/123", true],
    ["https://mobile.x.com/user/status/123", true],
    ["https://twitter.com/user/status/123", true],
    ["https://mobile.twitter.com/user/status/123", true],
    ["https://x.com/user", false],
    ["https://example.com/user/status/123", false]
])("isXPostUrl classifies %s", (url, expected) => {
    expect(isXPostUrl(url)).toBe(expected);
});
