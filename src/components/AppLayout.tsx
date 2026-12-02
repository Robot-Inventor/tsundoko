// oxlint-disable import/max-dependencies -- The layout wires navigation, search, tags, and account state.
import { AccountProvider, MobileAccountMenu, SidebarAccountMenu } from "./AccountMenu";
import { Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { PencilIcon, SparklesIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { SearchContext, desktopLayout, useSearch } from "../hooks/useSearch";
import { type TagChange, TagEditDialog } from "./TagEditDialog";
import { TagListContext, useTagList } from "../hooks/useTagList";
import { type TagSummary, tagNameKey } from "../lib/tags";
import { getPage, getTagParam } from "../lib/page-title";
import { ActionDrawer } from "./ActionDrawer";
import { BookmarkActionsProvider } from "./BookmarkActionsProvider";
import { HeaderSearch } from "./HeaderSearch";
import { MainNavigation } from "./MainNavigation";
import { MobileMenu } from "./MobileMenu";
import { OfflineBanner } from "./OfflineBanner";
import { SearchProgress } from "./SearchProgress";
import { TagRuleSettingsDialog } from "./TagRuleSettingsDialog";
import { cn } from "../lib/utils";
import { useAccountState } from "../hooks/useAccount";
import { useLocale } from "../hooks/useLocale";
import { usePresentedLocation } from "../hooks/usePresentedLocation";
import { useTranslation } from "react-i18next";

const Logo = ({ className }: { className: string }): ReactNode => (
    <img alt="Tsundoko" className={className} height={370} src="/logo.svg" width={1666} />
);

const MobilePageTitle = ({ query, searchOpen }: { query: string; searchOpen: boolean }): ReactNode => {
    const { pathname } = usePresentedLocation();
    const { t: translate } = useTranslation();
    const page = getPage(pathname);
    const pageLabel = getTagParam(pathname) ?? translate(page.label);
    const label = query === "" ? pageLabel : translate("search.resultsFor", { query });

    return (
        <h1
            aria-label={label}
            className={cn(
                "absolute left-1/2 top-[calc(env(safe-area-inset-top)_+_1.75rem)] max-w-[calc(100%_-_8rem)] -translate-x-1/2 -translate-y-1/2 truncate text-base font-semibold transition-opacity duration-200 md:hidden motion-reduce:transition-none",
                searchOpen && "opacity-0"
            )}
            inert={searchOpen}
            title={label}
        >
            {label}
        </h1>
    );
};

// oxlint-disable-next-line max-lines-per-function, max-statements -- The layout composes the header, sidebar, and overlays in one tree; splitting it would only thread the same state through props.
const AppLayout = (): ReactNode => {
    const { pathname } = usePresentedLocation();
    const isBookmarkListPage = pathname === "/" || pathname === "/archive" || pathname.startsWith("/tags/");
    const search = useSearch(isBookmarkListPage, pathname);
    const tagList = useTagList();
    const [menuOpen, setMenuOpen] = useState(false);
    const [editingTag, setEditingTag] = useState<TagSummary | null>(null);
    const [rulesTag, setRulesTag] = useState<TagSummary | null>(null);
    const [actionsTag, setActionsTag] = useState<TagSummary | null>(null);
    const [shownActionsTag, setShownActionsTag] = useState<TagSummary | null>(null);
    const desktopHomeLink = useRef<HTMLAnchorElement>(null);
    const accountState = useAccountState();
    const { account } = accountState;
    const { locale, setLocale } = useLocale();
    const appliedAccountLocale = useRef(false);
    const navigate = useNavigate();
    const params = useParams({ strict: false });
    const { t: translate } = useTranslation();
    const currentTag = typeof params.tag === "string" ? params.tag : "";

    const closeMenu = (): void => {
        setMenuOpen(false);
    };

    const openTagActions = (tag: TagSummary): void => {
        setActionsTag(tag);
        setShownActionsTag(tag);
    };

    const followRenamedTag = ({ from, to }: TagChange): void => {
        if (currentTag && tagNameKey(currentTag) === tagNameKey(from)) {
            void navigate({
                params: {
                    tag: to
                },
                replace: true,
                search: true,
                to: "/tags/$tag"
            });
        }
    };

    const leaveDeletedTag = (name: string): void => {
        if (currentTag && tagNameKey(currentTag) === tagNameKey(name)) {
            void navigate({ replace: true, to: "/" });
        }
    };

    useEffect(() => {
        if (account?.locale && !appliedAccountLocale.current) {
            appliedAccountLocale.current = true;

            if (account.locale !== locale) {
                setLocale(account.locale);
            }
        }
    }, [account?.locale, locale, setLocale]);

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
        <TagListContext.Provider value={tagList}>
            <AccountProvider value={accountState}>
                <header className="sticky top-0 z-20 flex h-[calc(3.5rem_+_env(safe-area-inset-top))] items-center gap-2 border-b bg-background px-3 pt-[env(safe-area-inset-top)] md:px-4">
                    <MobileMenu
                        finalFocus={() => (window.matchMedia(desktopLayout).matches ? desktopHomeLink.current : true)}
                        onOpenChange={setMenuOpen}
                        open={menuOpen}
                        searchOpen={search.searchOpen}
                    >
                        <div className="mb-6 flex items-center justify-between gap-3 ps-6 pe-3">
                            <Logo className="block h-auto w-1/2" />
                            {account && <MobileAccountMenu account={account} onNavigate={closeMenu} />}
                        </div>
                        <MainNavigation
                            onEditTag={setEditingTag}
                            onLongPressTag={openTagActions}
                            onNavigate={closeMenu}
                            onRulesTag={setRulesTag}
                        />
                    </MobileMenu>
                    <Logo className="hidden h-auto w-32 md:block" />
                    <MobilePageTitle query={search.query} searchOpen={search.searchOpen} />
                    <HeaderSearch search={search} visible={isBookmarkListPage} />
                    {/* Only bookmark list pages fetch a list, so only they can show search progress. */}
                    {isBookmarkListPage ? (
                        <SearchProgress loading={search.isListLoading} searching={search.isSearching} />
                    ) : null}
                </header>

                <div className="flex min-h-[calc(100dvh_-_3.5rem_-_env(safe-area-inset-top))]">
                    <aside className="sticky top-[calc(3.5rem_+_env(safe-area-inset-top))] hidden h-[calc(100dvh_-_3.5rem_-_env(safe-area-inset-top))] w-56 shrink-0 flex-col overflow-y-auto border-e bg-sidebar text-sidebar-foreground md:flex">
                        <MainNavigation
                            homeLinkRef={desktopHomeLink}
                            onEditTag={setEditingTag}
                            onLongPressTag={openTagActions}
                            onRulesTag={setRulesTag}
                        />
                        {account && (
                            <div className="mt-auto border-t p-3">
                                <SidebarAccountMenu account={account} />
                            </div>
                        )}
                    </aside>
                    <main
                        className={cn(
                            "min-w-0 flex-1 p-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))] md:p-6 md:pb-6",
                            isBookmarkListPage && search.query === "" && "max-md:pt-0"
                        )}
                    >
                        <SearchContext value={search}>
                            <BookmarkActionsProvider>
                                <Outlet />
                            </BookmarkActionsProvider>
                        </SearchContext>
                    </main>
                </div>
            </AccountProvider>

            <ActionDrawer
                actions={
                    shownActionsTag
                        ? [
                              {
                                  deferUntilClosed: true,
                                  icon: PencilIcon,
                                  label: translate("tag.edit"),
                                  onSelect: (): void => {
                                      setEditingTag(shownActionsTag);
                                  }
                              },
                              {
                                  deferUntilClosed: true,
                                  icon: SparklesIcon,
                                  label: translate("tag.rules"),
                                  onSelect: (): void => {
                                      setRulesTag(shownActionsTag);
                                  }
                              }
                          ]
                        : []
                }
                onOpenChange={(open): void => {
                    if (!open) {
                        setActionsTag(null);
                    }
                }}
                open={actionsTag !== null}
                title={shownActionsTag?.name ?? ""}
            />

            {editingTag ? (
                <TagEditDialog
                    key={editingTag.id}
                    onClose={() => {
                        setEditingTag(null);
                    }}
                    onDeleted={leaveDeletedTag}
                    onSaved={followRenamedTag}
                    tag={editingTag}
                />
            ) : null}

            {rulesTag ? (
                <TagRuleSettingsDialog
                    key={rulesTag.id}
                    onClose={() => {
                        setRulesTag(null);
                    }}
                    tag={rulesTag}
                />
            ) : null}

            <OfflineBanner />
        </TagListContext.Provider>
    );
};

export { AppLayout };
