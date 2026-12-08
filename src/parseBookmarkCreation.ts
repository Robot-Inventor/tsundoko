import { bookmarkUrl } from "./lib/bookmarkUrl";
import { normalizeTagNames } from "./lib/tags";
import { type } from "arktype";

const previewRequest = type("string.json.parse").to({
    tags: type("string[]").optional(),
    url: bookmarkUrl
});

const parseBookmarkCreation = (
    body: string
): { tags: string[]; url: URL } | { error: "bookmark.invalidUrl" | "tag.invalid" } => {
    const input = previewRequest(body);

    if (input instanceof type.errors) {
        return {
            error: "bookmark.invalidUrl"
        };
    }

    const tags = normalizeTagNames(input.tags ?? []);

    return tags
        ? {
              tags,
              url: input.url
          }
        : {
              error: "tag.invalid"
          };
};

export { parseBookmarkCreation };
