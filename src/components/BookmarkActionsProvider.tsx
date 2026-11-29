import { BookmarkActionsContext, useBookmarkActionsState } from "../hooks/useBookmarkActions";
import type { ReactNode } from "react";

const BookmarkActionsProvider = ({ children }: { children: ReactNode }): ReactNode => {
    const value = useBookmarkActionsState();

    return <BookmarkActionsContext.Provider value={value}>{children}</BookmarkActionsContext.Provider>;
};

export { BookmarkActionsProvider };
