import { type ToolResponse, callTool, userId } from "./toolsFixture";
import { expect } from "vitest";
import { type } from "arktype";

const tagResult = type({
    color: "string | null",
    id: "string",
    name: "string"
});

const expectedCount = 1;

const callWriteTool = (name: string, args: Record<string, unknown>): Promise<ToolResponse> =>
    callTool(name, args, { scopes: ["bookmarks:read", "bookmarks:write"] });

const updateTagTool = (id: string, name: string, color: string | null): Promise<ToolResponse> =>
    callWriteTool("update_tag", { color, id, name });

const createTaggedBookmark = async (path: string, tagName: string): Promise<void> => {
    const { saveTestBookmark } = await import("../db/bookmarkFixture");
    const saved = await saveTestBookmark(userId, path);

    await callWriteTool("update_bookmark", { id: saved.id, tags: [tagName] });
};

const updatesTagNameAndColor = async (): Promise<void> => {
    const { listTags } = await import("../db/tags");

    await createTaggedBookmark("tag-update", "Teal");

    const tag = (await listTags(userId)).find((entry) => entry.name === "Teal");

    if (!tag) throw new Error("Tag was not created.");

    expect((await updateTagTool(tag.id, "VRChatワールド", "#12A594")).error).toBeUndefined();

    const found = (await listTags(userId)).find((entry) => entry.id === tag.id);

    expect(found?.color).toBe("#12a594");
    expect(found?.count).toBe(expectedCount);
    expect(found?.name).toBe("VRChatワールド");

    await updateTagTool(tag.id, "VRChatワールド", null);

    expect((await listTags(userId)).find((entry) => entry.id === tag.id)?.color).toBeNull();
};

const keepsMergeTarget = async (): Promise<void> => {
    const { listTags } = await import("../db/tags");

    await createTaggedBookmark("merge-source", "MergeFrom");
    await createTaggedBookmark("merge-target", "MergeInto");

    const tags = await listTags(userId);
    const source = tags.find((entry) => entry.name === "MergeFrom");
    const target = tags.find((entry) => entry.name === "MergeInto");

    if (!source || !target) throw new Error("Tags were not created.");

    await updateTagTool(target.id, "MergeInto", "#12a594");

    const merged = await updateTagTool(source.id, "MergeInto", "#0091ff");

    const mergedTag = tagResult(JSON.parse(merged.result?.content?.[0]?.text ?? "{}"));

    if (mergedTag instanceof type.errors) throw new Error("Unexpected tag response.");

    expect(mergedTag.color).toBe("#12a594");
    expect(mergedTag.id).toBe(target.id);
    expect(mergedTag.name).toBe("MergeInto");

    expect((await listTags(userId)).map((entry) => entry.name)).not.toContain("MergeFrom");
};

const rejectsInvalidTagColor = async (): Promise<void> => {
    const body = await updateTagTool("0194f1c4-0000-7000-8000-000000000000", "Teal", "blue");

    expect(body.result?.content?.[0]?.text).toContain("Invalid color");
};

export { keepsMergeTarget, rejectsInvalidTagColor, updatesTagNameAndColor };
