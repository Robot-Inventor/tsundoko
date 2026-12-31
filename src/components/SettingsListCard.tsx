import { Fragment, type ReactNode } from "react";
import { FormError } from "./FormError";

interface SettingsListCardProps<T> {
    emptyMessage: string;
    error?: string | null | undefined;
    itemKey: (item: T) => string;
    items: T[] | null | undefined;
    renderItem: (item: T) => ReactNode;
}

const SettingsListCard = <T,>({
    emptyMessage,
    error,
    itemKey,
    items,
    renderItem
}: SettingsListCardProps<T>): ReactNode => {
    if (!items && !error) return null;

    return (
        <div className="divide-y rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
            <FormError className="px-4 py-3">{error}</FormError>
            {items && !items.length ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>
            ) : null}
            {items?.length ? (
                <ul className="divide-y">
                    {items.map((item) => (
                        <Fragment key={itemKey(item)}>{renderItem(item)}</Fragment>
                    ))}
                </ul>
            ) : null}
        </div>
    );
};

export { SettingsListCard };
