const datePublishedKeys = [
    "datePublished",
    "https://schema.org/datePublished",
    "http://schema.org/datePublished"
] as const;

const maxDepth = 32;
const rootDepth = 0;
const childDepthStep = 1;

const dateValue = (value: unknown): string | null => {
    if (typeof value === "string") {
        return value.trim() || null;
    }

    if (typeof value === "number") {
        return Number.isFinite(value) ? String(value) : null;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            const found = dateValue(item);

            if (found) {
                return found;
            }
        }

        return null;
    }

    if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) {
            if (key === "@value") {
                return dateValue(child);
            }
        }
    }

    return null;
};

const findOnNode = (entries: Array<[string, unknown]>): string | null => {
    for (const [key, child] of entries) {
        if (datePublishedKeys.some((candidate) => candidate === key)) {
            const found = dateValue(child);

            if (found) {
                return found;
            }
        }
    }

    return null;
};

const findDate = (value: unknown, depth: number): string | null => {
    const traversable = value !== null && typeof value === "object";

    if (depth > maxDepth || !traversable) {
        return null;
    }

    const isArray = Array.isArray(value);
    const entries: Array<[string, unknown]> = isArray ? [] : Object.entries(value);
    const ownDate = findOnNode(entries);

    if (ownDate) {
        return ownDate;
    }

    const children: unknown[] = isArray ? value : entries.map(([, entry]) => entry);

    for (const child of children) {
        const found = findDate(child, depth + childDepthStep);

        if (found) {
            return found;
        }
    }

    return null;
};

const jsonLdDatePublished = (jsonLD?: object[]): string | null => findDate(jsonLD, rootDepth);

export { jsonLdDatePublished };
