import { type ReaderSwipeTarget, defaultReaderSwipeAction, resolveSwipeTarget } from "../lib/swipeActions";
import type { Bookmark } from "../lib/bookmark";
import type { ReaderContent } from "../lib/readerData";
import { toBookmark } from "../lib/bookmarkClient";
import { useAccountContext } from "./useAccount";
import { useBookmarkActions } from "./useBookmarkActions";
import { useState } from "react";

interface ReaderPullUpAction {
    editingBookmark: Bookmark | null;
    finishEditing: () => void;
    performAction: () => boolean;
    pullUpTarget: ReaderSwipeTarget;
}

const useReaderPullUpAction = (bookmark: ReaderContent | null | undefined, onActed: () => void): ReaderPullUpAction => {
    const { account } = useAccountContext();
    const { requestAction } = useBookmarkActions();
    const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
    const pullUpTarget = resolveSwipeTarget(
        account?.swipeActionReaderUp ?? defaultReaderSwipeAction,
        bookmark?.archived ?? false
    );

    const performAction = (): boolean => {
        if (!bookmark) return false;

        if (pullUpTarget === "close") {
            onActed();

            return false;
        }

        const { archived: _archived, content: _content, ...saved } = bookmark;
        const target = toBookmark(saved);

        if (pullUpTarget === "edit") {
            setEditingBookmark(target);

            return true;
        }

        requestAction(pullUpTarget, target);
        onActed();

        return false;
    };

    return {
        editingBookmark,
        finishEditing: (): void => {
            setEditingBookmark(null);
        },
        performAction,
        pullUpTarget
    };
};

export { type ReaderPullUpAction, useReaderPullUpAction };
