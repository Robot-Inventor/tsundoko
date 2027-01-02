import { defaultReaderSwipeAction, defaultSwipeActions } from "../lib/swipeActions";
import { OptionSelect } from "./OptionSelect";
import type { ReactNode } from "react";
import { useAccountContext } from "../hooks/useAccount";
import { useSwipeActionChange } from "../hooks/useSwipeToOpenMenu";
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

    const readerOptions = [
        ...options,
        {
            label: translate("bookmark.actionCloseReader"),
            value: "close"
        }
    ] as const;

    const selects = [
        {
            field: "swipeActionLeft",
            items: options,
            label: translate("settings.swipeActionLeft"),
            value: account?.swipeActionLeft ?? defaultSwipeActions.left,
            wide: false
        },
        {
            field: "swipeActionRight",
            items: options,
            label: translate("settings.swipeActionRight"),
            value: account?.swipeActionRight ?? defaultSwipeActions.right,
            wide: false
        },
        {
            field: "swipeActionReaderUp",
            items: readerOptions,
            label: translate("settings.swipeActionReaderUp"),
            value: account?.swipeActionReaderUp ?? defaultReaderSwipeAction,
            wide: true
        }
    ] as const;

    return (
        <div className="space-y-3 py-4">
            <p className="text-sm font-medium">{translate("settings.swipeActionLabel")}</p>
            <div className="grid grid-cols-2 gap-3">
                {selects.map((select) => (
                    <div className={`space-y-1.5 ${select.wide ? "col-span-2" : ""}`} key={select.field}>
                        <p className="text-sm text-muted-foreground">{select.label}</p>
                        <OptionSelect
                            ariaLabel={select.label}
                            className="w-full"
                            items={select.items}
                            onValueChange={(value) => {
                                change(select.field, value);
                            }}
                            value={select.value}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
};

export { SwipeActionSettings };
