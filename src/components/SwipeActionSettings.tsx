import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import type { ReactNode } from "react";
import { defaultSwipeActions } from "../lib/swipeActions";
import { useAccountContext } from "../hooks/useAccount";
import { useSwipeActionChange } from "../hooks/useSwipeActionChange";
import { useTranslation } from "react-i18next";

const SwipeActionSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const change = useSwipeActionChange(account);
    const { t: translate } = useTranslation();

    const options = [
        {
            label: translate("bookmark.actionArchive"),
            value: "archive"
        },
        {
            label: translate("bookmark.actionDelete"),
            value: "delete"
        },
        {
            label: translate("bookmark.actionEdit"),
            value: "edit"
        }
    ] as const;

    const selects = [
        {
            field: "swipeActionLeft",
            label: translate("settings.swipeActionLeft"),
            value: account?.swipeActionLeft ?? defaultSwipeActions.left
        },
        {
            field: "swipeActionRight",
            label: translate("settings.swipeActionRight"),
            value: account?.swipeActionRight ?? defaultSwipeActions.right
        }
    ] as const;

    return (
        <div className="space-y-2">
            <p className="text-sm font-medium">{translate("settings.swipeActionLabel")}</p>
            <div className="flex gap-2">
                {selects.map((select) => (
                    <div className="space-y-1" key={select.field}>
                        <p className="text-xs text-muted-foreground">{select.label}</p>
                        <Select
                            items={options}
                            onValueChange={(value) => {
                                change(select.field, value);
                            }}
                            value={select.value}
                        >
                            <SelectTrigger aria-label={select.label} className="w-36">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {options.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                ))}
            </div>
        </div>
    );
};

export { SwipeActionSettings };
