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
    const names = new Map<string, string>();

    for (const value of values) {
        const name = trimTagName(value);
        if (!name || name.length > maxTagLength) return null;

        const key = tagNameKey(name);
        if (!names.has(key)) {
            names.set(key, name);
        }
    }

    return names.size > maxTagsPerBookmark ? null : [...names.values()];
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
