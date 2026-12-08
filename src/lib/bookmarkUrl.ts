import { type } from "arktype";

const maxBookmarkUrlLength = 2000;
const maxImageUrlLength = 4096;

const parsedUrl = type("string.url.parse");

const httpUrl = (maxLength: number): typeof parsedUrl =>
    type("string.trim")
        .to(type("string").atMostLength(maxLength))
        .to(parsedUrl)
        .narrow((url) => {
            const isHttp = url.protocol === "http:" || url.protocol === "https:";

            return isHttp && !url.username && !url.password && url.href.length <= maxLength;
        });

const bookmarkUrl = httpUrl(maxBookmarkUrlLength);
const imageUrl = httpUrl(maxImageUrlLength);

const parseUrl = (schema: typeof bookmarkUrl, input: string): URL | null => {
    const parsed = schema(input);

    return parsed instanceof type.errors ? null : parsed;
};

const parseBookmarkUrl = (input: string): URL | null => parseUrl(bookmarkUrl, input);
const parseImageUrl = (input: string): URL | null => parseUrl(imageUrl, input);

export { bookmarkUrl, maxBookmarkUrlLength, maxImageUrlLength, parseBookmarkUrl, parseImageUrl };
