import { Hono } from "hono";
import { bookmarkRoutes } from "./bookmarkReadApi";
import { bookmarkWriteApi } from "./bookmarkWriteApi";

const bookmarkApi = new Hono<{ Variables: { userId: string } }>()
    .route("/", bookmarkRoutes)
    .route("/", bookmarkWriteApi);

type BookmarkApi = typeof bookmarkApi;

export { type BookmarkApi, bookmarkApi };
