import { Hono } from "hono";
import { bookmarkCreateApi } from "./bookmarkCreateApi";
import { bookmarkListApi } from "./bookmarkListApi";
import { bookmarkMutationApi } from "./bookmarkMutationApi";
import { bookmarkReadApi } from "./bookmarkReadApi";

const bookmarkApi = new Hono<{ Variables: { userId: string } }>()
    .route("/", bookmarkReadApi)
    .route("/", bookmarkListApi)
    .route("/", bookmarkCreateApi)
    .route("/", bookmarkMutationApi);

type BookmarkApi = typeof bookmarkApi;

export { type BookmarkApi, bookmarkApi };
