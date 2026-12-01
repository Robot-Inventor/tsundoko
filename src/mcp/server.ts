import { type AuthInfo, McpServer, createMcpHandler } from "@modelcontextprotocol/server";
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
import { hasTokenPermission, scopesToPermissions } from "../lib/tokenPermissions";
import packageInfo from "../../package.json";
import { type } from "arktype";

// oxlint-disable-next-line max-statements, max-lines-per-function -- Registering the tools is one linear wiring step.
const createServer = ({ authInfo }: { authInfo?: AuthInfo }): McpServer => {
    const server = new McpServer({ name: "tsundoko", version: packageInfo.version });
    const userId = authInfo?.clientId;
    const permissions = scopesToPermissions(authInfo?.scopes ?? []);

    if (!userId) {
        return server;
    }

    const searchTool = server.registerTool(
        "search_bookmarks",
        {
            annotations: {
                readOnlyHint: true
            },
            description:
                "Search the user's saved bookmarks by keyword and semantic similarity. Returns title, URL, description, tags, and dates. Pass the returned nextCursor with limit to page through results; the first page also lists semantic-only matches in related.",
            inputSchema: searchInput
        },
        async (input) => searchBookmarks(userId, input)
    );

    const getTool = server.registerTool(
        "get_bookmark",
        {
            annotations: {
                readOnlyHint: true
            },
            description:
                "Fetch one saved bookmark by id, including the extracted article body as Markdown. Long articles are truncated.",
            inputSchema: bookmarkIdInput
        },
        async ({ id }) => getBookmark(userId, id)
    );

    const relatedTool = server.registerTool(
        "list_related_bookmarks",
        {
            annotations: {
                readOnlyHint: true
            },
            description:
                "List up to 5 saved bookmarks semantically closest to one bookmark, by id. Returns title, URL, description, tags, and dates, ordered by embedding similarity.",
            inputSchema: bookmarkIdInput
        },
        async ({ id }) => listRelatedBookmarks(userId, id)
    );

    const tagsTool = server.registerTool(
        "list_tags",
        {
            annotations: {
                readOnlyHint: true
            },
            description: "List the user's tags with their bookmark counts and colors.",
            inputSchema: type({})
        },
        async () => listTagsForTool(userId)
    );

    const addTool = server.registerTool(
        "add_bookmark",
        {
            description:
                "Save a URL as a bookmark. The server fetches the page title, description, and thumbnail, so this may take a few seconds.",
            inputSchema: addBookmarkInput
        },
        async (input) => addBookmark(userId, input)
    );

    const updateTool = server.registerTool(
        "update_bookmark",
        {
            description: "Update a bookmark's title and/or tags. Providing tags replaces the full tag list.",
            inputSchema: updateBookmarkInput
        },
        async (input) => editBookmark(userId, input)
    );

    const archiveTool = server.registerTool(
        "archive_bookmark",
        {
            description: "Archive a bookmark, or restore it from the archive when archived is false.",
            inputSchema: archiveBookmarkInput
        },
        async ({ archived, id }) => setArchived(userId, id, archived)
    );

    const updateTagTool = server.registerTool(
        "update_tag",
        {
            description:
                "Update a tag's name and color. A name another tag already uses merges the two, and the existing tag keeps its name and color. Color is a hex value like #12a594, or null to clear it.",
            inputSchema: updateTagInput
        },
        async (input) => editTag(userId, input)
    );

    const deleteTool = server.registerTool(
        "delete_bookmark",
        {
            annotations: {
                destructiveHint: true
            },
            description: "Permanently delete a bookmark. This cannot be undone.",
            inputSchema: bookmarkIdInput
        },
        async ({ id }) => removeBookmark(userId, id)
    );

    if (!hasTokenPermission(permissions, "read")) {
        searchTool.disable();
        getTool.disable();
        relatedTool.disable();
        tagsTool.disable();
    }

    if (!hasTokenPermission(permissions, "write")) {
        addTool.disable();
        updateTool.disable();
        archiveTool.disable();
        updateTagTool.disable();
    }

    if (!hasTokenPermission(permissions, "delete")) {
        deleteTool.disable();
    }

    return server;
};

const mcpHandler = createMcpHandler(createServer);

export { mcpHandler };
