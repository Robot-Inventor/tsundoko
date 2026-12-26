// oxlint-disable eslint-core-js/camelcase -- Fixture field names mirror the external Fxtwitter API, which uses snake_case.
import { describe, expect, it, vi } from "vitest";
import { parseXStatus } from "./fxtwitter";
import { renderXStatus } from "./xPostPreview";

const textLength = 120;
const titleLimit = 100;
const emojiCount = 60;
const titleTailCount = 40;
const reposts = 3;
const likes = 100;
const videoDuration = 20;
const unreachableImage = "https://127.0.0.1/image.jpg";
const finishedPollEnd = "2000-01-01T00:00:00Z";
const openPollEnd = "2100-01-01T00:00:00Z";

const baseStatus = {
    author: {
        avatar_url: unreachableImage,
        name: "テスト太郎",
        protected: true,
        screen_name: "test_user",
        verification: {
            type: "organization",
            verified: true
        }
    },
    bookmarks: 12,
    created_timestamp: 1_798_239_604,
    likes,
    replies: 2,
    reposts,
    text: "あ".repeat(textLength),
    views: 456
} as const;

const textOnlyStatus = {
    code: 200,
    message: "OK",
    status: baseStatus
} as const;

const statusWith = (extra: Record<string, unknown>): Record<string, unknown> => ({
    ...textOnlyStatus,
    status: {
        ...baseStatus,
        ...extra
    }
});

describe("parseXStatus", () => {
    it("extracts the status from a Fxtwitter response", () => {
        const tweet = parseXStatus(textOnlyStatus);

        expect(tweet.text).toBe("あ".repeat(textLength));
        expect(tweet.author.screen_name).toBe("test_user");
        expect(tweet.author.name).toBe("テスト太郎");
        expect(tweet.reposts).toBe(reposts);
        expect(tweet.likes).toBe(likes);
    });

    it("accepts a status without optional fields", () => {
        const tweet = parseXStatus({
            code: 200,
            status: {
                author: {
                    avatar_url: null,
                    name: "A",
                    screen_name: "a"
                },
                created_timestamp: 0,
                likes: 0,
                replies: 0,
                reposts: 0,
                text: "hello"
            }
        });

        expect(tweet.text).toBe("hello");
        expect(tweet.media).toBeUndefined();
        expect(tweet.poll).toBeUndefined();
    });

    it("rejects a tombstone status", () => {
        expect(() =>
            parseXStatus({
                code: 404,
                status: {
                    message: "This post is deleted",
                    provider: "twitter",
                    reason: "deleted",
                    type: "tombstone"
                }
            })
        ).toThrow();
    });

    it("rejects a response without a status", () => {
        expect(() => parseXStatus({ code: 404, message: "Not Found" })).toThrow();
    });
});

describe("renderXStatus", () => {
    it("renders a PNG and uses the post text as the title and description", async () => {
        const { description, png, siteName, title } = await renderXStatus(parseXStatus(textOnlyStatus));

        expect(png).toBeDefined();
        expect(title).toBe("あ".repeat(titleLimit));
        expect(description).toBe("あ".repeat(textLength));
        expect(siteName).toBe("X (@test_user)");
    });

    it("truncates the title at grapheme boundaries", async () => {
        const { title } = await renderXStatus(
            parseXStatus(statusWith({ text: "🏮".repeat(emojiCount) + "あ".repeat(emojiCount) }))
        );

        expect(title).toBe("🏮".repeat(emojiCount) + "あ".repeat(titleTailCount));
    });

    it("falls back to a null title and description for an empty text", async () => {
        const { description, title } = await renderXStatus(parseXStatus(statusWith({ text: "" })));

        expect(title).toBeNull();
        expect(description).toBeNull();
    });
});

const pollChoices = [
    {
        count: 5,
        label: "A"
    },
    {
        count: 2,
        label: "B"
    }
] as const;

describe("renderXStatus attachments", () => {
    it("renders media, a quote, and a finished poll without fetching their images", async () => {
        const { png, title } = await renderXStatus(
            parseXStatus(
                statusWith({
                    media: {
                        all: [
                            {
                                height: 100,
                                type: "photo",
                                url: unreachableImage,
                                width: 200
                            },
                            {
                                duration: videoDuration,
                                height: 100,
                                thumbnail_url: unreachableImage,
                                type: "video",
                                url: unreachableImage,
                                width: 200
                            },
                            {
                                height: 100,
                                type: "gif",
                                url: unreachableImage,
                                width: 200
                            }
                        ]
                    },
                    poll: {
                        choices: pollChoices,
                        ends_at: finishedPollEnd
                    },
                    quote: {
                        author: {
                            avatar_url: null,
                            name: "B",
                            screen_name: "b_user"
                        },
                        created_timestamp: 0,
                        likes: 0,
                        replies: 0,
                        reposts: 0,
                        text: "quoted"
                    }
                })
            )
        );

        expect(png).toBeDefined();
        expect(title).toBe("あ".repeat(titleLimit));
    });

    it("maps an open poll to seconds left", async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2000-06-01T00:00:00Z"));

        try {
            const { png } = await renderXStatus(
                parseXStatus(
                    statusWith({
                        poll: {
                            choices: pollChoices,
                            ends_at: openPollEnd
                        }
                    })
                )
            );

            expect(png).toBeDefined();
        } finally {
            vi.useRealTimers();
        }
    });
});
