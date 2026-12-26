// oxlint-disable eslint-core-js/camelcase -- Field names mirror the external Fxtwitter API, which uses snake_case.
import type { Author, Counts, Media, Poll, Post, Verified } from "@xeet/core";
import { fetchValidImage } from "./imageCache";
import { millisecondsPerSecond } from "./http";
import { type } from "arktype";

const maxQuoteLevels = 2;
const quoteLevelStep = 1;
const rootDepth = 0;
const noSecondsLeft = 0;

const xAuthor = type({
    avatar_url: "string | null",
    name: "string",
    "protected?": "boolean",
    screen_name: "string",
    "verification?": {
        type: "'business' | 'government' | 'individual' | 'organization' | null"
    }
});

const xMediaItem = type({
    "altText?": "string",
    "duration?": "number",
    height: "number",
    "thumbnail_url?": "string | null",
    type: "'gif' | 'photo' | 'video'",
    url: "string",
    width: "number"
});

const xPoll = type({
    choices: type({ count: "number", label: "string" }).array(),
    ends_at: "string"
});

const xTweet = type({
    author: xAuthor,
    "bookmarks?": "number | null",
    created_timestamp: "number",
    likes: "number",
    "media?": {
        "all?": "unknown[]"
    },
    "poll?": xPoll,
    "quote?": "unknown",
    replies: "number",
    reposts: "number",
    text: "string",
    "views?": "number | null"
});

type XAuthor = typeof xAuthor.infer;

type XPoll = typeof xPoll.infer;

type XTweet = typeof xTweet.infer;

const verifiedKinds = {
    business: "business",
    government: "government",
    individual: "blue",
    organization: "business"
} as const satisfies Record<string, Verified>;

const parseXStatus = (data: unknown): XTweet => {
    const parsed = type({ status: xTweet })(data);

    if (parsed instanceof type.errors) throw new Error("The Fxtwitter response did not contain a valid status");

    return parsed.status;
};

const toBase64Image = async (url: string | null): Promise<string | null> => {
    if (!url) return null;

    const image = await fetchValidImage(url).catch(() => null);

    return image ? Buffer.from(image.bytes).toString("base64") : null;
};

const toXeetAuthor = (author: XAuthor, avatar: string | null): Author => {
    const xeetAuthor: Author = {
        handle: author.screen_name,
        name: author.name
    };

    if (avatar) {
        xeetAuthor.avatar = avatar;
    }

    const verified = author.verification?.type ? verifiedKinds[author.verification.type] : null;

    if (verified) {
        xeetAuthor.verified = verified;
    }

    if (author.protected) {
        xeetAuthor.protected = true;
    }

    return xeetAuthor;
};

const toXeetMedia = async (items: readonly unknown[]): Promise<Media[]> => {
    const parsed = items.flatMap((item) => {
        const media = xMediaItem(item);

        return media instanceof type.errors ? [] : [media];
    });

    return Promise.all(
        parsed.map(async (item): Promise<Media> => {
            const poster = item.type === "photo" ? item.url : (item.thumbnail_url ?? item.url);
            const data = await toBase64Image(poster);
            const media: Media = {
                height: item.height,
                kind: item.type === "photo" ? "image" : item.type,
                width: item.width
            };

            if (item.altText) {
                media.alt = item.altText;
            }

            if (item.duration) {
                media.duration = item.duration;
            }

            if (data) {
                media.data = data;
            }

            return media;
        })
    );
};

const toXeetPoll = (poll: XPoll): Poll => {
    const secondsLeft = (Date.parse(poll.ends_at) - Date.now()) / millisecondsPerSecond;
    const choices = poll.choices.map((choice) => choice.label);
    const finished = !Number.isFinite(secondsLeft) || secondsLeft <= noSecondsLeft;

    return finished
        ? {
              choices,
              votes: poll.choices.map((choice) => choice.count)
          }
        : {
              choices,
              secondsLeft: Math.ceil(secondsLeft)
          };
};

const toXeetCounts = (tweet: XTweet): Counts => {
    const counts: Counts = {
        likes: tweet.likes,
        replies: tweet.replies,
        reposts: tweet.reposts
    };

    const bookmarks = tweet.bookmarks ?? null;

    if (bookmarks) {
        counts.bookmarks = bookmarks;
    }

    const views = tweet.views ?? null;

    if (views) {
        counts.views = views;
    }

    return counts;
};

const buildPost = async (tweet: XTweet, depth: number): Promise<Post> => {
    const buildQuote = async (): Promise<Post | null> => {
        const quoteDepth = depth + quoteLevelStep;

        if (quoteDepth > maxQuoteLevels) return null;

        const parsed = xTweet(tweet.quote);

        return parsed instanceof type.errors ? null : buildPost(parsed, quoteDepth);
    };

    const [avatar, media, quote] = await Promise.all([
        toBase64Image(tweet.author.avatar_url),
        toXeetMedia(tweet.media?.all ?? []),
        buildQuote()
    ]);

    const post: Post = {
        author: toXeetAuthor(tweet.author, avatar),
        counts: toXeetCounts(tweet),
        createdAt: new Date(tweet.created_timestamp * millisecondsPerSecond).toISOString(),
        text: tweet.text
    };

    if (media.length) {
        post.media = media;
    }

    if (tweet.poll) {
        post.poll = toXeetPoll(tweet.poll);
    }

    if (quote) {
        post.quote = quote;
    }

    return post;
};

const toXeetPost = (tweet: XTweet): Promise<Post> => buildPost(tweet, rootDepth);

export { parseXStatus, toXeetPost, type XTweet };
