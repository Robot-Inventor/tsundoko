import { TagRuleMergeError, deleteTag, listTags, updateTag } from "./db/tags";
import { applyTagRules, listTagRules, replaceTagRules } from "./db/tagRules";
import { maxTagRulesRequestBytes, tagIdParam, tagRulesPayload, tagUpdatePayload } from "./tagApiPayload";
import { tagListRateLimit, tagWriteRateLimit } from "./lib/rateLimits";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { httpStatus } from "./lib/httpStatus";
import { requestBodyLimit } from "./lib/requestBodyLimit";

const tagApi = new Hono<{ Variables: { userId: string } }>()
    .get("/api/tags", tagListRateLimit, async (context) => {
        context.header("Cache-Control", "no-store");

        try {
            return context.json(await listTags(context.get("userId")), httpStatus.ok);
        } catch {
            return context.json(apiError("tag.loadFailed"), httpStatus.internalServerError);
        }
    })
    .patch(
        "/api/tags/:id",
        tagWriteRateLimit,
        requestBodyLimit("tag.tooLong"),
        tagIdParam,
        tagUpdatePayload,
        async (context) => {
            context.header("Cache-Control", "no-store");
            const { id } = context.req.valid("param");
            const { color, name } = context.req.valid("json");

            try {
                const updated = await updateTag({ color, id, name, userId: context.get("userId") });

                return updated
                    ? context.body(null, httpStatus.noContent)
                    : context.json(apiError("tag.notFound"), httpStatus.notFound);
            } catch (error) {
                if (error instanceof TagRuleMergeError) {
                    return context.json(apiError("tagRule.mergeBlocked"), httpStatus.conflict);
                }

                return context.json(apiError("tag.saveFailed"), httpStatus.internalServerError);
            }
        }
    )
    .delete("/api/tags/:id", tagWriteRateLimit, tagIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const deleted = await deleteTag(id, context.get("userId"));

            return deleted
                ? context.body(null, httpStatus.noContent)
                : context.json(apiError("tag.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("tag.saveFailed"), httpStatus.internalServerError);
        }
    })
    .get("/api/tags/:id/rules", tagListRateLimit, tagIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const rules = await listTagRules(id, context.get("userId"));

            return rules
                ? context.json(rules, httpStatus.ok)
                : context.json(apiError("tag.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("tagRule.loadFailed"), httpStatus.internalServerError);
        }
    })
    .put(
        "/api/tags/:id/rules",
        tagWriteRateLimit,
        requestBodyLimit("tagRule.tooLong", maxTagRulesRequestBytes),
        tagIdParam,
        tagRulesPayload,
        async (context) => {
            context.header("Cache-Control", "no-store");
            const { id } = context.req.valid("param");
            const { rules } = context.req.valid("json");

            try {
                const replaced = await replaceTagRules(id, context.get("userId"), rules);

                return replaced
                    ? context.body(null, httpStatus.noContent)
                    : context.json(apiError("tag.notFound"), httpStatus.notFound);
            } catch {
                return context.json(apiError("tagRule.saveFailed"), httpStatus.internalServerError);
            }
        }
    )
    .post("/api/tags/:id/rules/apply", tagWriteRateLimit, tagIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const tagged = await applyTagRules(id, context.get("userId"));

            return tagged === null
                ? context.json(apiError("tag.notFound"), httpStatus.notFound)
                : context.json({ tagged }, httpStatus.ok);
        } catch {
            return context.json(apiError("tagRule.applyFailed"), httpStatus.internalServerError);
        }
    });

type TagApi = typeof tagApi;

export { type TagApi, tagApi };
