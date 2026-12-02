import {
    type AuthInfo,
    McpServer,
    type StandardSchemaWithJSON,
    type ToolCallback,
    createMcpHandler
} from "@modelcontextprotocol/server";
import { type TokenAction, hasTokenPermission, scopesToPermissions } from "../lib/tokenPermissions";
import {
    addBookmark,
    addBookmarkInput,
    archiveBookmarkInput,
    bookmarkIdInput,
    editBookmark,
    editTag,
    getBookmark,
    listRelatedBookmarks,
    listTagsForTool,
    removeBookmark,
    searchBookmarks,
    searchInput,
    setArchived,
    updateBookmarkInput,
    updateTagInput
} from "./tools";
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
// oxlint-enable eslint-core-js/camelcase

const createServer = ({ authInfo }: { authInfo?: AuthInfo }): McpServer => {
    const server = new McpServer({ name: "tsundoko", version: packageInfo.version });
    const userId = authInfo?.clientId;
    const permissions = scopesToPermissions(authInfo?.scopes ?? []);

    if (!userId) {
        return server;
    }

    // oxlint-disable-next-line max-params -- The four arguments are the tool's immutable registration fields.
    const register = <TInput extends StandardSchemaWithJSON>(
        action: TokenAction,
        name: keyof typeof descriptions,
        inputSchema: TInput,
        handler: ToolCallback<TInput>
    ): void => {
        const description = descriptions[name];
        const tool = server.registerTool(name, { ...toolHints[action], description, inputSchema }, handler);

        if (!hasTokenPermission(permissions, action)) {
            tool.disable();
        }
    };

    register("read", "search_bookmarks", searchInput, async (input) => searchBookmarks(userId, input));
    register("read", "get_bookmark", bookmarkIdInput, async ({ id }) => getBookmark(userId, id));
    register("read", "list_related_bookmarks", bookmarkIdInput, async ({ id }) => listRelatedBookmarks(userId, id));
    register("read", "list_tags", type({}), async () => listTagsForTool(userId));
    register("write", "add_bookmark", addBookmarkInput, async (input) => addBookmark(userId, input));
    register("write", "update_bookmark", updateBookmarkInput, async (input) => editBookmark(userId, input));
    register("write", "archive_bookmark", archiveBookmarkInput, async ({ archived, id }) =>
        setArchived(userId, id, archived)
    );

    register("write", "update_tag", updateTagInput, async (input) => editTag(userId, input));
    register("delete", "delete_bookmark", bookmarkIdInput, async ({ id }) => removeBookmark(userId, id));

    return server;
};

const mcpHandler = createMcpHandler(createServer);

export { mcpHandler };
