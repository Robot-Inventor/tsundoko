import { type ReactNode, useEffect, useState } from "react";
import { type UseSearchResult, desktopLayout } from "../hooks/useSearch";
import { HeaderSearch } from "./HeaderSearch";
import { LogoLink } from "./LogoLink";
import { MainNavigation } from "./MainNavigation";
import { MobileMenu } from "./MobileMenu";
import { MobilePageTitle } from "./MobilePageTitle";
import type { TagSummary } from "../lib/tags";
import { useNavigationScrollReset } from "../hooks/useNavigationScrollReset";

interface LayoutNavigationProps {
    desktopHomeLink: React.RefObject<HTMLAnchorElement | null>;
    isBookmarkListPage: boolean;
    onEditTag: (tag: TagSummary) => void;
    onLongPressTag: (tag: TagSummary) => void;
    onRulesTag: (tag: TagSummary) => void;
    search: UseSearchResult;
}

const AppHeader = ({
    desktopHomeLink,
    isBookmarkListPage,
    onEditTag,
    onLongPressTag,
    onRulesTag,
    search
}: LayoutNavigationProps): ReactNode => {
    const [menuOpen, setMenuOpen] = useState(false);
    const scrollReset = useNavigationScrollReset();

    const closeMenu = (): void => {
        scrollReset.onNavigate();
        setMenuOpen(false);
    };

    const handleMenuOpenChange = (nextOpen: boolean): void => {
        if (nextOpen) {
            scrollReset.onOpen();
        }

        setMenuOpen(nextOpen);
    };

    useEffect(() => {
        const desktop = window.matchMedia(desktopLayout);
        const closeOnDesktop = (event: MediaQueryListEvent): void => {
            if (event.matches) {
                setMenuOpen(false);
            }
        };

        desktop.addEventListener("change", closeOnDesktop);

        return (): void => {
            desktop.removeEventListener("change", closeOnDesktop);
        };
    }, []);

    return (
        <header
            data-app-header=""
            className="sticky top-0 z-20 flex h-[calc(3.5rem_+_env(safe-area-inset-top))] items-center gap-2 border-b bg-background px-3 pt-[env(safe-area-inset-top)] md:border-b-0 md:bg-sidebar md:px-4"
        >
            <MobileMenu
                finalFocus={() => (window.matchMedia(desktopLayout).matches ? desktopHomeLink.current : true)}
                onCloseComplete={scrollReset.onCloseComplete}
                onNavigate={closeMenu}
                onOpenChange={handleMenuOpenChange}
                open={menuOpen}
                searchOpen={search.searchOpen}
            >
                <MainNavigation
                    onEditTag={onEditTag}
                    onLongPressTag={onLongPressTag}
                    onNavigate={closeMenu}
                    onRulesTag={onRulesTag}
                />
            </MobileMenu>
            <LogoLink className="hidden w-32 md:block md:translate-y-1" />
            <MobilePageTitle query={search.query} searchOpen={search.searchOpen} />
            <HeaderSearch search={search} visible={isBookmarkListPage} />
        </header>
    );
};

export { AppHeader, type LayoutNavigationProps };
