import {
    index,
    integer,
    pgEnum,
    pgTable,
    primaryKey,
    text,
    timestamp,
    uniqueIndex,
    uuid,
    vector
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

const embeddingDimensions = 1536;

const thumbnailFitEnum = pgEnum("thumbnail_fit", ["top", "center"]);

const bookmarks = pgTable(
    "bookmarks",
    {
        addedAt: timestamp({ precision: 3, withTimezone: true }).notNull().defaultNow(),
        archivedAt: timestamp({ withTimezone: true }),
        content: text(),
        description: text(),
        embedding: vector({ dimensions: embeddingDimensions }),
        faviconUrl: text(),
        id: uuid().primaryKey().defaultRandom(),
        publishedAt: timestamp({ precision: 3, withTimezone: true }),
        readingTime: integer(),
        siteName: text().notNull(),
        thumbnailFit: thumbnailFitEnum().notNull().default("center"),
        thumbnailUrl: text(),
        title: text().notNull(),
        url: text().notNull(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" })
    },
    (table) => [
        uniqueIndex("bookmarks_user_id_url_idx").on(table.userId, table.url),
        index("bookmarks_embedding_idx").using("hnsw", table.embedding.op("vector_cosine_ops"))
    ]
);

const tags = pgTable(
    "tags",
    {
        color: text(),
        id: uuid().primaryKey().defaultRandom(),
        name: text().notNull(),
        normalizedName: text("normalized_name").notNull(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" })
    },
    (table) => [uniqueIndex("tags_user_id_normalized_name_idx").on(table.userId, table.normalizedName)]
);

const bookmarkTags = pgTable(
    "bookmark_tags",
    {
        bookmarkId: uuid("bookmark_id")
            .notNull()
            .references(() => bookmarks.id, { onDelete: "cascade" }),
        tagId: uuid("tag_id")
            .notNull()
            .references(() => tags.id, { onDelete: "cascade" })
    },
    (table) => [
        primaryKey({ columns: [table.bookmarkId, table.tagId] }),
        index("bookmark_tags_tag_id_idx").on(table.tagId)
    ]
);

const tagRuleFieldEnum = pgEnum("tag_rule_field", ["content", "host", "title", "url"]);
const tagRuleLogicEnum = pgEnum("tag_rule_logic", ["and", "or"]);
const tagRuleOperatorEnum = pgEnum("tag_rule_operator", ["contains", "matches", "notContains"]);

const tagRules = pgTable(
    "tag_rules",
    {
        field: tagRuleFieldEnum().notNull(),
        id: uuid().primaryKey().defaultRandom(),
        logic: tagRuleLogicEnum().notNull(),
        operator: tagRuleOperatorEnum().notNull(),
        position: integer().notNull(),
        tagId: uuid("tag_id")
            .notNull()
            .references(() => tags.id, { onDelete: "cascade" }),
        value: text().notNull()
    },
    (table) => [index("tag_rules_tag_id_position_idx").on(table.tagId, table.position)]
);

export * from "./auth-schema";
export {
    bookmarkTags,
    bookmarks,
    embeddingDimensions,
    tagRuleFieldEnum,
    tagRuleLogicEnum,
    tagRuleOperatorEnum,
    tagRules,
    tags,
    thumbnailFitEnum
};
