import { createContext, useContext } from "react";
import type { TagSummary } from "../lib/tags";
import { queryKeys } from "../lib/queryKeys";
import { tagClient } from "../lib/tagClient";
import { useQuery } from "@tanstack/react-query";

interface TagListState {
    tags: TagSummary[];
}

const fetchTags = async (): Promise<TagSummary[]> => {
    const response = await tagClient.api.tags.$get();

    if (!response.ok) {
        throw new Error("Could not load tags.");
    }

    return [...(await response.json())].sort((left, right) => left.name.localeCompare(right.name));
};

const useTagList = (): TagListState => {
    const { data: tags } = useQuery({
        queryFn: fetchTags,
        queryKey: queryKeys.tags
    });

    return {
        tags: tags ?? []
    };
};

const TagListContext = createContext<TagListState | null>(null);

// Lives in AppLayout so the sidebar and the add dialog share one fetched list.
const useTagListContext = (): TagListState => {
    const context = useContext(TagListContext);

    if (!context) {
        throw new Error("useTagListContext requires the tag list context from AppLayout.");
    }

    return context;
};

export { TagListContext, useTagList, useTagListContext };
