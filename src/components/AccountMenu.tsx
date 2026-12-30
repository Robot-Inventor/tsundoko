import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "./ui/dropdown-menu";
import { EllipsisVerticalIcon, LogOutIcon, SettingsIcon } from "lucide-react";
import { Link, useRouter } from "@tanstack/react-router";
import type { Account } from "../lib/tagClient";
import { Button } from "./ui/button";
import type { ReactNode } from "react";
import { signOut } from "../lib/client";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

const AccountAvatar = ({ account, size = "default" }: { account: Account; size?: "default" | "lg" }): ReactNode => (
    <Avatar size={size}>
        <AvatarImage alt="" referrerPolicy="no-referrer" src={account.avatarUrl} />
        <AvatarFallback aria-hidden="true">{Array.from(account.name)[0] ?? ""}</AvatarFallback>
    </Avatar>
);

const AccountNames = ({ account }: { account: Account }): ReactNode => (
    <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={account.name}>
            {account.name}
        </p>
        <p className="truncate text-xs text-muted-foreground" title={account.email}>
            {account.email}
        </p>
    </div>
);

const AccountMenuItems = ({ onNavigate }: { onNavigate?: () => void }): ReactNode => {
    const router = useRouter();
    const queryClient = useQueryClient();
    const { t: translate } = useTranslation();

    const handleSignOut = async (): Promise<void> => {
        await signOut(queryClient);
        await router.invalidate();
        await router.navigate({ to: "/signin" });
    };

    return (
        <>
            <DropdownMenuItem onClick={onNavigate} render=<Link to="/settings" />>
                <SettingsIcon aria-hidden="true" />
                {translate("common.settings")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
                onClick={() => {
                    onNavigate?.();
                    void handleSignOut();
                }}
                variant="destructive"
            >
                <LogOutIcon aria-hidden="true" />
                {translate("common.signOut")}
            </DropdownMenuItem>
        </>
    );
};

const SidebarAccountMenu = ({ account }: { account: Account }): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <DropdownMenu>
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
                <AccountMenuItems />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

const MobileAccountMenu = ({ account, onNavigate }: { account: Account; onNavigate: () => void }): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={translate("common.accountMenuLabel", { name: account.name })}
                render=<Button className="size-11 rounded-full" size="icon" variant="ghost" />
            >
                <AccountAvatar account={account} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64" sideOffset={8}>
                <DropdownMenuGroup>
                    <DropdownMenuLabel className="p-2 text-foreground">
                        <AccountNames account={account} />
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <AccountMenuItems onNavigate={onNavigate} />
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export { AccountAvatar, MobileAccountMenu, SidebarAccountMenu };
