import { type ReactNode, useRef, useState } from "react";
import { TagListContext, useTagList } from "../hooks/useTagEditorActions";
import { AccountContext } from "../hooks/useAccount";
import { AppHeader } from "./AppHeader";
import { AppWorkspace } from "./AppWorkspace";
import { LayoutTagDialogs } from "./LayoutTagDialogs";
import type { TagSummary } from "../lib/tags";
import { useLayoutAccount } from "./useAccountLocale";
import { usePresentedLocation } from "../hooks/usePresentedLocation";
import { useSearch } from "../hooks/useSearch";

const AppLayout = (): ReactNode => {
    const { pathname } = usePresentedLocation();
    const isBookmarkListPage = pathname === "/" || pathname === "/archive" || pathname.startsWith("/tags/");
    const search = useSearch(isBookmarkListPage, pathname);
    const tagList = useTagList();
    const [editingTag, setEditingTag] = useState<TagSummary | null>(null);
    const [rulesTag, setRulesTag] = useState<TagSummary | null>(null);
    const [actionsTag, setActionsTag] = useState<TagSummary | null>(null);
    const [shownActionsTag, setShownActionsTag] = useState<TagSummary | null>(null);
    const desktopHomeLink = useRef<HTMLAnchorElement>(null);
    const accountState = useLayoutAccount();
    const openTagActions = (tag: TagSummary): void => {
        setActionsTag(tag);
        setShownActionsTag(tag);
    };

    const navigation = {
        desktopHomeLink,
        isBookmarkListPage,
        onEditTag: setEditingTag,
        onLongPressTag: openTagActions,
        onRulesTag: setRulesTag,
        search
    } as const;

    return (
        <TagListContext.Provider value={tagList}>
            <AccountContext value={accountState}>
                <AppHeader {...navigation} />
                <AppWorkspace {...navigation} />
            </AccountContext>

            <LayoutTagDialogs
                actionsTag={actionsTag}
                editingTag={editingTag}
                rulesTag={rulesTag}
                setActionsTag={setActionsTag}
                setEditingTag={setEditingTag}
                setRulesTag={setRulesTag}
                shownActionsTag={shownActionsTag}
            />
        </TagListContext.Provider>
    );
};

export { AppLayout };
