import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "../db/testDatabase";
import { afterAll, beforeAll, vi } from "vitest";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { type } from "arktype";
import { user } from "../db/auth-schema";

const requestId = 1;
const userId = "user-a";
const otherUserId = "user-b";
const pagerUserId = "user-pages";
const toolResponse = type({
    "error?": {
        message: "string"
    },
    "result?": {
        "content?": type({
            text: "string"
        }).array()
    }
});

const searchResultItem = type({
    id: "string",
    title: "string"
});

const searchResultPage = type({
    bookmarks: searchResultItem.array(),
    nextCursor: "string | null",
    related: searchResultItem.array()
});

const state: { current?: TestDatabase } = {};

beforeAll(async () => {
    const setup = await startTestDatabase();
    state.current = setup;

    await setup.database.insert(user).values([
        {
            createdAt: new Date(),
            email: "a@example.com",
            id: userId,
            name: "A",
            updatedAt: new Date()
        },
        {
            createdAt: new Date(),
            email: "b@example.com",
            id: otherUserId,
            name: "B",
            updatedAt: new Date()
        },
        {
            createdAt: new Date(),
            email: "pages@example.com",
            id: pagerUserId,
            name: "Pages",
            updatedAt: new Date()
        }
    ]);

    process.env["BETTER_AUTH_SECRET"] = "test-secret-at-least-thirty-two-characters";
    process.env["BETTER_AUTH_URL"] = "http://localhost:3300";
    process.env["DATABASE_URL"] = setup.connectionUri;
    delete process.env["EMBEDDING_API_KEY"];
    process.env["ENABLE_SIGNUP"] = "false";

    vi.resetModules();
}, containerTimeoutMs);

afterAll(async () => {
    await state.current?.client.end();
});

const authInfo = (scopes: string[], ownerId = userId): AuthInfo => ({
    clientId: ownerId,
    scopes,
    token: "test-token"
});

const callTool = async (
    name: string,
    args: Record<string, unknown>,
    { ownerId = userId, scopes }: { ownerId?: string; scopes: string[] }
): Promise<typeof toolResponse.infer> => {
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
    const data = text
        .split("\n")
        .find((line) => line.startsWith("data: "))
        ?.slice("data: ".length);

    const parsed = toolResponse(JSON.parse(data ?? text));

    if (parsed instanceof type.errors) {
        throw new Error("Unexpected MCP response.");
    }

    return parsed;
};

const searchResult = async (
    scopes: string[],
    args: Record<string, unknown> = {},
    ownerId = userId
): Promise<typeof searchResultPage.infer> => {
    const body = await callTool("search_bookmarks", args, { ownerId, scopes });
    const text = body.result?.content?.[0]?.text;
    const parsed = searchResultPage(text ? JSON.parse(text) : "");

    if (parsed instanceof type.errors) {
        throw new Error("Unexpected search response.");
    }

    return parsed;
};

const collectSearchIds = async (pageSize: number): Promise<string[]> => {
    const ids: string[] = [];
    let cursor: string | null = null;

    do {
        // oxlint-disable-next-line no-await-in-loop -- Each page cursor comes from the previous response.
        const page = await searchResult(
            ["bookmarks:read"],
            cursor
                ? {
                      cursor,
                      limit: pageSize
                  }
                : {
                      limit: pageSize
                  },
            pagerUserId
        );

        ids.push(...page.bookmarks.map((bookmark) => bookmark.id));
        cursor = page.nextCursor;
    } while (cursor);

    return ids;
};

export { callTool, collectSearchIds, otherUserId, pagerUserId, searchResult, userId };
