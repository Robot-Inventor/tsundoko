// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

import type { ReadingTimeFilter } from "./bookmark";

const readingTimeValues = ["long", "medium", "short"] as const;

const toReadingTimeFilter = (value: string): ReadingTimeFilter | null =>
    readingTimeValues.find((candidate) => candidate === value) ?? null;

const parseSearchQuery = (search: Record<string, unknown>): { q?: string } => {
    const raw = search["q"];
    const trimmed = typeof raw === "string" ? raw.trim() : "";

    if (!trimmed) {
        return {};
    }

    return {
        q: trimmed
    };
};

interface ListSearch {
    q?: string;
    readingTime?: ReadingTimeFilter;
}

const parseListSearch = (search: Record<string, unknown>): ListSearch => {
    const parsed: ListSearch = parseSearchQuery(search);
    const readingTime = toReadingTimeFilter(typeof search["readingTime"] === "string" ? search["readingTime"] : "");

    if (readingTime) {
        parsed.readingTime = readingTime;
    }

    return parsed;
};

export { type ListSearch, parseListSearch, parseSearchQuery, toReadingTimeFilter };
