import type { AuthInfo } from "@modelcontextprotocol/server";
import { setupTestDatabase } from "../db/testDatabase";
import { type } from "arktype";

const requestId = 1;
const userId = "user-a";
const otherUserId = "user-b";
const pagerUserId = "user-pages";

const toolError = type({ message: "string" });
const toolResult = type({ "content?": type({ text: "string" }).array() });
const toolResponse = type({ "error?": toolError, "result?": toolResult });

type ToolResponse = typeof toolResponse.infer;
type ToolArgs = Record<string, unknown>;

const searchResultItem = type({ id: "string", title: "string" });

const searchResultPage = type({
    bookmarks: searchResultItem.array(),
    nextCursor: "string | null",
    related: searchResultItem.array()
});

type SearchResultPage = typeof searchResultPage.infer;

setupTestDatabase([userId, otherUserId, pagerUserId]);

const authInfo = (scopes: string[], ownerId = userId): AuthInfo => ({
    clientId: ownerId,
    scopes,
    token: "test-token"
});

const callTool = async (
    name: string,
    args: ToolArgs,
    { ownerId = userId, scopes }: { ownerId?: string; scopes: string[] }
): Promise<ToolResponse> => {
    const { mcpHandler } = await import("./server");
    const response = await mcpHandler.fetch(
        new Request("http://localhost:3300/api/mcp", {
            body: JSON.stringify({
                id: requestId,
                jsonrpc: "2.0",
                method: "tools/call",
                params: {
                    arguments: args,
                    name
                }
            }),
            headers: {
                accept: "application/json, text/event-stream",
                "content-type": "application/json"
            },
            method: "POST"
        }),
        { authInfo: authInfo(scopes, ownerId) }
    );

    const text = await response.text();
    const data = /^data: (?<data>.*)$/mu.exec(text)?.groups?.["data"];
    const parsed = toolResponse(JSON.parse(data ?? text));

    if (parsed instanceof type.errors) throw new Error("Unexpected MCP response.");

    return parsed;
};

const searchResult = async (scopes: string[], args: ToolArgs = {}, ownerId = userId): Promise<SearchResultPage> => {
    const body = await callTool("search_bookmarks", args, { ownerId, scopes });
    const text = body.result?.content?.[0]?.text;
    const parsed = searchResultPage(text ? JSON.parse(text) : "");

    if (parsed instanceof type.errors) throw new Error("Unexpected search response.");

    return parsed;
};

const readScopes: string[] = ["bookmarks:read"];

const collectSearchIds = async (pageSize: number): Promise<string[]> => {
    const ids: string[] = [];
    let cursor: string | null = null;

    do {
        // oxlint-disable-next-line no-await-in-loop -- Each page cursor comes from the previous response.
        const page = await searchResult(readScopes, { cursor: cursor ?? "", limit: pageSize }, pagerUserId);

        ids.push(...page.bookmarks.map((bookmark) => bookmark.id));
        cursor = page.nextCursor;
    } while (cursor);

    return ids;
};

export { callTool, collectSearchIds, otherUserId, pagerUserId, searchResult, type ToolResponse, userId };
