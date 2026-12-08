import { errorResult, textResult, withRateLimit } from "./toolResults";
import { isValidTagColor, normalizeTagNames } from "../lib/tags";
import { tagWriteLimiter } from "../lib/rateLimits";
import { type } from "arktype";
import { updateTag } from "../db/tags";

const updateTagInput = type({
    color: "string | null",
    id: "string.uuid",
    name: "string"
});

const editTag = withRateLimit(tagWriteLimiter, async (userId, input: typeof updateTagInput.infer) => {
    const [name] = normalizeTagNames([input.name]) ?? [];
    const color = input.color?.toLowerCase() ?? null;

    if (!name) {
        return errorResult("Invalid tag name.");
    }

    if (!isValidTagColor(color)) {
        return errorResult("Invalid color. Use a hex value like #12a594, or null to clear it.");
    }

    const updated = await updateTag({ color, id: input.id, name, userId });

    return updated ? textResult(updated) : errorResult("Tag not found.");
});

export { editTag, updateTagInput };
