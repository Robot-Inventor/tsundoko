import { beforeAll, describe, expect, it, vi } from "vitest";
import { type } from "arktype";

const requestId = 1;
const coldStartTimeoutMs = 15_000;

const readTools = ["search_bookmarks", "get_bookmark", "list_related_bookmarks", "list_tags"] as const;
const writeTools = ["add_bookmark", "update_bookmark", "archive_bookmark", "update_tag"] as const;
const readScopes = ["bookmarks:read"] as const;
const writeScopes = ["bookmarks:read", "bookmarks:write"] as const;
const deleteScopes = ["bookmarks:read", "bookmarks:write", "bookmarks:delete"] as const;
const allWriteTools = [...readTools, ...writeTools] as const;

const toolShape = type({ name: "string" });
const toolsListResponse = type({
    "error?": {
        message: "string"
    },
    "result?": {
        "tools?": toolShape.array()
    }
});

beforeAll(() => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";
    process.env.ENABLE_SIGNUP = "false";

    vi.resetModules();
});

const callMcp = async (body: Record<string, unknown>, scopes: string[]): Promise<typeof toolsListResponse.infer> => {
    const { mcpHandler } = await import("./server");
    const response = await mcpHandler.fetch(
        new Request("http://localhost:3300/api/mcp", {
            body: JSON.stringify({ id: requestId, jsonrpc: "2.0", ...body }),
            headers: [
                ["accept", "application/json, text/event-stream"],
                ["content-type", "application/json"]
            ],
            method: "POST"
        }),
        {
            authInfo: {
                clientId: "user-a",
                scopes,
                token: "test-token"
            }
        }
    );

    const text = await response.text();
    const data = /^data: (?<data>.*)$/mu.exec(text)?.groups?.data;

    return toolsListResponse.assert(JSON.parse(data ?? text));
};

describe("MCP tool visibility", () => {
    it.each([
        ["lists only read tools for a read token", readScopes, readTools],
        ["lists read and write tools for a write token", writeScopes, allWriteTools],
        ["lists every tool for a delete token", deleteScopes, [...allWriteTools, "delete_bookmark"]]
    ] as const)("%s", { timeout: coldStartTimeoutMs }, async (_description, scopes, expected) => {
        const body = await callMcp({ method: "tools/list" }, [...scopes]);
        const names = body.result?.tools?.map((tool) => tool.name) ?? [];

        expect(names).toEqual(expected);
    });

    it("refuses a disabled tool", async () => {
        const body = await callMcp(
            {
                method: "tools/call",
                params: {
                    arguments: {
                        id: "0194f1c4-0000-7000-8000-000000000000"
                    },
                    name: "delete_bookmark"
                }
            },
            [...readScopes]
        );

        expect(body.error?.message).toContain("disabled");
    });
});
