import * as mcp from "@modelcontextprotocol/server";
import { type TokenAction, hasTokenPermission, scopesToPermissions } from "../lib/account";
import { addBookmarkInput, archiveBookmarkInput, bookmarkIdInput, updateBookmarkInput } from "./bookmarkToolInput";
import { editTag, updateTagInput } from "./tagTools";
import { getBookmark, listRelatedBookmarks, listTagsForTool, searchBookmarks, searchInput } from "./readTools";
import { removeBookmark, setArchived } from "./toolHelpers";
import { addBookmark } from "./addBookmarkTool";
import { editBookmark } from "./editBookmarkTool";
import packageInfo from "../../package.json";
import { type } from "arktype";

const toolHints = {
    delete: {
        annotations: {
            destructiveHint: true
        }
    },
    read: {
        annotations: {
            readOnlyHint: true
        }
    },
    write: {}
} as const;

// oxlint-disable eslint-core-js/camelcase -- The keys are the published MCP tool names.

const descriptions = {
    add_bookmark:
        "Save a URL as a bookmark. The server fetches the page title, description, and thumbnail, so this may take a few seconds.",
    archive_bookmark: "Archive a bookmark, or restore it from the archive when archived is false.",
    delete_bookmark: "Permanently delete a bookmark. This cannot be undone.",
    get_bookmark:
        "Fetch one saved bookmark by id, including the extracted article body as Markdown. Long articles are truncated.",
    list_related_bookmarks:
        "List up to 5 saved bookmarks semantically closest to one bookmark, by id. Returns title, URL, description, tags, and dates, ordered by embedding similarity.",
    list_tags: "List the user's tags with their bookmark counts and colors.",
    search_bookmarks:
        "Search the user's saved bookmarks by keyword and semantic similarity. Returns title, URL, description, tags, dates, and reading time. Pass sortBy to order the list (ignored while a query filters it), and readingTime to keep only items readable in roughly that many minutes. Pass the returned nextCursor with limit to page through results; the first page also lists semantic-only matches in related.",
    update_bookmark: "Update a bookmark's title and/or tags. Providing tags replaces the full tag list.",
    update_tag:
        "Update a tag's name and color. A name another tag already uses merges the two, and the existing tag keeps its name and color. Color is a hex value like #12a594, or null to clear it."
} as const;

type ToolRegistrar = <TInput extends mcp.StandardSchemaWithJSON>(
    name: keyof typeof descriptions,
    inputSchema: TInput,
    handler: mcp.ToolCallback<TInput>
) => void;

const createServer = ({ authInfo }: { authInfo?: mcp.AuthInfo }): mcp.McpServer => {
    const server = new mcp.McpServer({ name: "tsundoko", version: packageInfo.version });
    const userId = authInfo?.clientId;
    const permissions = scopesToPermissions(authInfo?.scopes ?? []);

    if (!userId) return server;

    const register = (action: TokenAction): ToolRegistrar => {
        const allowed = hasTokenPermission(permissions, action);

        return (name, inputSchema, handler): void => {
            const tool = server.registerTool(
                name,
                { ...toolHints[action], description: descriptions[name], inputSchema },
                handler
            );

            if (!allowed) {
                tool.disable();
            }
        };
    };

    const registerRead = register("read");
    const registerWrite = register("write");
    const registerDelete = register("delete");

    registerRead("search_bookmarks", searchInput, (input) => searchBookmarks(userId, input));

    registerRead("get_bookmark", bookmarkIdInput, ({ id }) => getBookmark(userId, id));

    registerRead("list_related_bookmarks", bookmarkIdInput, ({ id }) => listRelatedBookmarks(userId, id));

    registerRead("list_tags", type({}), () => listTagsForTool(userId));

    registerWrite("add_bookmark", addBookmarkInput, (input) => addBookmark(userId, input));

    registerWrite("update_bookmark", updateBookmarkInput, (input) => editBookmark(userId, input));

    registerWrite("archive_bookmark", archiveBookmarkInput, ({ archived, id }) => setArchived(userId, id, archived));

    registerWrite("update_tag", updateTagInput, (input) => editTag(userId, input));

    registerDelete("delete_bookmark", bookmarkIdInput, ({ id }) => removeBookmark(userId, id));

    return server;
};

const mcpHandler = mcp.createMcpHandler(createServer);

export { mcpHandler };
