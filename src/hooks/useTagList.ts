import { createContext, useCallback, useContext } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TagSummary } from "../lib/tags";
import { queryKeys } from "../lib/queryKeys";
import { tagClient } from "../lib/tagClient";

interface TagListState {
    reload: () => void;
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
    const queryClient = useQueryClient();
    const { data: tags } = useQuery({
        queryFn: fetchTags,
        queryKey: queryKeys.tags
    });

    const reload = useCallback((): void => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
    }, [queryClient]);

    return {
        reload,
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
