import { Drawer, DrawerContent, DrawerTitle } from "./ui/drawer";
import { type ReactNode, useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../lib/utils";

interface DrawerAction {
    deferUntilClosed?: boolean | undefined;
    icon: LucideIcon;
    label: string;
    onSelect: () => void;
    variant?: "default" | "destructive" | undefined;
}

interface ActionDrawerProps {
    actions: DrawerAction[];
    onOpenChange: (open: boolean) => void;
    open: boolean;
    title: string;
}

const ActionDrawer = ({ actions, onOpenChange, open, title }: ActionDrawerProps): ReactNode => {
    const deferred = useRef<(() => void) | null>(null);

    useEffect(() => {
        if (open) {
            deferred.current = null;
        }
    }, [open]);

    return (
        <Drawer
            onOpenChange={onOpenChange}
            onOpenChangeComplete={(nextOpen) => {
                if (nextOpen || !deferred.current) return;

                const action = deferred.current;
                deferred.current = null;
                action();
            }}
            open={open}
            showSwipeHandle
        >
            <DrawerContent>
                <DrawerTitle className="sr-only">{title}</DrawerTitle>
                <ul className="py-2">
                    {actions.map(({ deferUntilClosed, icon: Icon, label, onSelect, variant }) => (
                        <li key={label}>
                            <button
                                className={cn(
                                    "flex w-full items-center gap-3 px-4 py-3 text-sm hover:bg-muted",
                                    variant === "destructive" &&
                                        "text-destructive hover:bg-destructive/10 dark:hover:bg-destructive/20"
                                )}
                                onClick={() => {
                                    if (deferUntilClosed) {
                                        deferred.current = onSelect;
                                    } else {
                                        onSelect();
                                    }

                                    onOpenChange(false);
                                }}
                                type="button"
                            >
                                <Icon aria-hidden="true" className="size-4" />
                                {label}
                            </button>
                        </li>
                    ))}
                </ul>
            </DrawerContent>
        </Drawer>
    );
};

export { ActionDrawer };
