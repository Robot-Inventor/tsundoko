import { BookmarkActionsContext, useBookmarkActionsState } from "../hooks/useBookmarkActions";
import type { LayoutNavigationProps } from "./AppHeader";
import { MainNavigation } from "./MainNavigation";
import { Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SearchContext } from "../hooks/useSearch";
import { SidebarAccountMenu } from "./AccountMenu";
import { useAccountContext } from "../hooks/useAccount";

const AppWorkspace = ({
    desktopHomeLink,
    onEditTag,
    onLongPressTag,
    onRulesTag,
    search
}: LayoutNavigationProps): ReactNode => {
    const { account } = useAccountContext();
    const bookmarkActions = useBookmarkActionsState();

    return (
        <div className="flex min-h-[calc(100dvh_-_3.5rem_-_env(safe-area-inset-top))] md:bg-sidebar">
            <aside className="sticky top-[calc(3.5rem_+_env(safe-area-inset-top))] hidden h-[calc(100dvh_-_3.5rem_-_env(safe-area-inset-top))] w-56 shrink-0 flex-col overflow-y-auto text-sidebar-foreground md:flex">
                <MainNavigation
                    homeLinkRef={desktopHomeLink}
                    onEditTag={onEditTag}
                    onLongPressTag={onLongPressTag}
                    onRulesTag={onRulesTag}
                />
                {account && (
                    <div className="mt-auto border-t p-3">
                        <SidebarAccountMenu account={account} />
                    </div>
                )}
            </aside>
            <main className="min-w-0 flex-1 bg-background p-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))] md:mt-2 md:rounded-tl-xl md:p-6 md:pb-6">
                <SearchContext value={search}>
                    <BookmarkActionsContext value={bookmarkActions}>
                        <Outlet />
                    </BookmarkActionsContext>
                </SearchContext>
            </main>
        </div>
    );
};

export { AppWorkspace };
