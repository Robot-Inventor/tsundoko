import { isTagColor } from "./tagColor";

const maxTagLength = 30;
const maxTagsPerBookmark = 10;

interface TagSummary {
    color: string | null;
    count: number;
    id: string;
    name: string;
}

const trimTagName = (value: string): string => value.trim();

const isValidTagColor = (color: string | null): boolean => color === null || isTagColor(color);

const tagNameKey = (value: string): string => trimTagName(value).toLowerCase();

const normalizeTagNames = (values: readonly string[]): string[] | null => {
    const names = values.map(trimTagName);

    if (names.some((name) => !name || name.length > maxTagLength)) {
        return null;
    }

    const seen = new Set<string>();

    const uniqueNames = names.filter((name) => {
        const key = tagNameKey(name);

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);

        return true;
    });

    return uniqueNames.length > maxTagsPerBookmark ? null : uniqueNames;
};

export {
    type TagSummary,
    isValidTagColor,
    maxTagLength,
    maxTagsPerBookmark,
    normalizeTagNames,
    tagNameKey,
    trimTagName
};
