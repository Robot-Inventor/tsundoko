import { TagRuleMergeError, deleteTag, listTags, updateTag } from "./db/tags";
import { apiError, orThrow } from "./lib/apiError";
import { applyTagRules, listTagRules, replaceTagRules } from "./db/tagRules";
import { maxTagRulesRequestBytes, tagIdParam, tagRulesPayload, tagUpdatePayload } from "./tagApiPayload";
import { tagListRateLimit, tagWriteRateLimit } from "./lib/rateLimits";
import { Hono } from "hono";
import { httpStatus } from "./lib/httpStatus";
import { requestBodyLimit } from "./lib/requestBodyLimit";

const tagApi = new Hono<{ Variables: { userId: string } }>()
    .get("/api/tags", tagListRateLimit, async (context) => {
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
        const { id } = context.req.valid("param");
        const deleted = await orThrow("tag.saveFailed", () => deleteTag(id, context.get("userId")));

        return deleted
            ? context.body(null, httpStatus.noContent)
            : context.json(apiError("tag.notFound"), httpStatus.notFound);
    })
    .get("/api/tags/:id/rules", tagListRateLimit, tagIdParam, async (context) => {
        const { id } = context.req.valid("param");
        const rules = await orThrow("tagRule.loadFailed", () => listTagRules(id, context.get("userId")));

        return rules ? context.json(rules, httpStatus.ok) : context.json(apiError("tag.notFound"), httpStatus.notFound);
    })
    .put(
        "/api/tags/:id/rules",
        tagWriteRateLimit,
        requestBodyLimit("tagRule.tooLong", maxTagRulesRequestBytes),
        tagIdParam,
        tagRulesPayload,
        async (context) => {
            const { id } = context.req.valid("param");
            const { rules } = context.req.valid("json");
            const replaced = await orThrow("tagRule.saveFailed", () =>
                replaceTagRules(id, context.get("userId"), rules)
            );

            return replaced
                ? context.body(null, httpStatus.noContent)
                : context.json(apiError("tag.notFound"), httpStatus.notFound);
        }
    )
    .post("/api/tags/:id/rules/apply", tagWriteRateLimit, tagIdParam, async (context) => {
        const { id } = context.req.valid("param");
        const tagged = await orThrow("tagRule.applyFailed", () => applyTagRules(id, context.get("userId")));

        return tagged === null
            ? context.json(apiError("tag.notFound"), httpStatus.notFound)
            : context.json({ tagged }, httpStatus.ok);
    });

type TagApi = typeof tagApi;

export { type TagApi, tagApi };
