import { callTool, userId } from "./toolsFixture";
import { expect } from "vitest";
import { type } from "arktype";

const tagResult = type({
    color: "string | null",
    id: "string",
    name: "string"
});

const createTaggedBookmark = async (path: string, tagName: string): Promise<void> => {
    const { saveBookmark } = await import("../db/bookmarks");
    const saved = await saveBookmark({
        preview: null,
        url: new URL(`https://example.com/${path}`),
        userId,
        xPost: null
    });

    if (!saved) {
        throw new Error("Bookmark was not saved.");
    }

    await callTool(
        "update_bookmark",
        {
            id: saved.id,
            tags: [tagName]
        },
        { scopes: ["bookmarks:read", "bookmarks:write"] }
    );
};

const updatesTagNameAndColor = async (): Promise<void> => {
    const { listTags } = await import("../db/tags");
    await createTaggedBookmark("tag-update", "Teal");

    const tag = (await listTags(userId)).find((entry) => entry.name === "Teal");

    if (!tag) {
        throw new Error("Tag was not created.");
    }

    const updated = await callTool(
        "update_tag",
        {
            color: "#12A594",
            id: tag.id,
            name: "VRChatワールド"
        },
        { scopes: ["bookmarks:read", "bookmarks:write"] }
    );

    expect(updated.error).toBeUndefined();
    expect((await listTags(userId)).find((entry) => entry.id === tag.id)).toEqual({
        color: "#12a594",
        count: 1,
        id: tag.id,
        name: "VRChatワールド"
    });

    await callTool(
        "update_tag",
        {
            color: null,
            id: tag.id,
            name: "VRChatワールド"
        },
        { scopes: ["bookmarks:read", "bookmarks:write"] }
    );

    expect((await listTags(userId)).find((entry) => entry.id === tag.id)?.color).toBeNull();
};

const keepsMergeTarget = async (): Promise<void> => {
    const { listTags } = await import("../db/tags");
    await createTaggedBookmark("merge-source", "MergeFrom");
    await createTaggedBookmark("merge-target", "MergeInto");

    const tags = await listTags(userId);
    const source = tags.find((entry) => entry.name === "MergeFrom");
    const target = tags.find((entry) => entry.name === "MergeInto");

    if (!source || !target) {
        throw new Error("Tags were not created.");
    }

    await callTool(
        "update_tag",
        {
            color: "#12a594",
            id: target.id,
            name: "MergeInto"
        },
        { scopes: ["bookmarks:read", "bookmarks:write"] }
    );

    const merged = await callTool(
        "update_tag",
        {
            color: "#0091ff",
            id: source.id,
            name: "MergeInto"
        },
        { scopes: ["bookmarks:read", "bookmarks:write"] }
    );

    const mergedTag = tagResult(JSON.parse(merged.result?.content?.[0]?.text ?? "{}"));

    if (mergedTag instanceof type.errors) {
        throw new Error("Unexpected tag response.");
    }

    expect(mergedTag).toEqual({
        color: "#12a594",
        id: target.id,
        name: "MergeInto"
    });

    expect((await listTags(userId)).map((entry) => entry.name)).not.toContain("MergeFrom");
};

const rejectsInvalidTagColor = async (): Promise<void> => {
    const body = await callTool(
        "update_tag",
        {
            color: "blue",
            id: "0194f1c4-0000-7000-8000-000000000000",
            name: "Teal"
        },
        { scopes: ["bookmarks:read", "bookmarks:write"] }
    );

    expect(body.result?.content?.[0]?.text).toContain("Invalid color");
};

export { keepsMergeTarget, rejectsInvalidTagColor, updatesTagNameAndColor };
