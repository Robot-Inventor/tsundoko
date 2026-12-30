import { AccountAvatar, AccountMenuItems, AccountNames } from "./AccountMenu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./ui/dropdown-menu";
import type { Account } from "../lib/tagClient";
import { Button } from "./ui/button";
import { EllipsisVerticalIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigationScrollReset } from "../hooks/useNavigationScrollReset";
import { useTranslation } from "react-i18next";

const SidebarAccountMenu = ({ account }: { account: Account }): ReactNode => {
    const { t: translate } = useTranslation();
    const scrollReset = useNavigationScrollReset();

    return (
        <DropdownMenu
            onOpenChange={(open) => {
                if (open) {
                    scrollReset.onOpen();
                }
            }}
            onOpenChangeComplete={(open) => {
                if (!open) {
                    scrollReset.onCloseComplete();
                }
            }}
        >
            <div className="flex items-center gap-2">
                <AccountAvatar account={account} />
                <AccountNames account={account} />
                <DropdownMenuTrigger
                    aria-label={translate("common.accountMenuLabel", { name: account.name })}
                    render=<Button
                        className="size-11 hover:bg-sidebar-accent dark:hover:bg-sidebar-accent"
                        size="icon"
                        variant="ghost"
                    />
                >
                    <EllipsisVerticalIcon aria-hidden="true" />
                </DropdownMenuTrigger>
            </div>
            <DropdownMenuContent align="end" className="w-52" side="top">
                <AccountMenuItems onNavigate={scrollReset.onNavigate} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export { SidebarAccountMenu };
