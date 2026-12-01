import { type ReactNode, useCallback, useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet";
import { Button } from "./ui/button";
import { MenuIcon } from "lucide-react";
import { cn } from "../lib/utils";
import { desktopLayout } from "../hooks/useSearch";
import { useSwipeToOpenMenu } from "../hooks/useSwipeToOpenMenu";
import { useTranslation } from "react-i18next";

interface MobileMenuProps {
    children: ReactNode;
    finalFocus: (closeType: string) => HTMLElement | boolean | null;
    onOpenChange: (open: boolean) => void;
    open: boolean;
    searchOpen: boolean;
}

const MobileMenu = ({ children, finalFocus, onOpenChange, open, searchOpen }: MobileMenuProps): ReactNode => {
    const [openedBySwipe, setOpenedBySwipe] = useState(false);
    const { t: translate } = useTranslation();

    const openBySwipe = useCallback((): void => {
        setOpenedBySwipe(true);
        onOpenChange(true);
    }, [onOpenChange]);

    const handleOpenChange = (nextOpen: boolean): void => {
        if (nextOpen) {
            setOpenedBySwipe(false);
        }

        onOpenChange(nextOpen);
    };

    const resolveFinalFocus = (closeType: string): HTMLElement | boolean | null => {
        const staysMobile = !window.matchMedia(desktopLayout).matches;
        const suppressReturnFocus = openedBySwipe && closeType !== "keyboard" && staysMobile;

        return suppressReturnFocus ? false : finalFocus(closeType);
    };

    useSwipeToOpenMenu({
        enabled: !open && !searchOpen,
        onOpen: openBySwipe
    });

    return (
        <Sheet onOpenChange={handleOpenChange} open={open}>
            <SheetTrigger
                aria-label={translate("common.openMenu")}
                render=<Button
                    className={cn(
                        "size-11 transition-opacity duration-200 md:hidden motion-reduce:transition-none",
                        searchOpen && "pointer-events-none opacity-0"
                    )}
                    inert={searchOpen}
                    size="icon"
                    variant="ghost"
                />
            >
                <MenuIcon aria-hidden="true" />
            </SheetTrigger>
            <SheetContent className="pt-[calc(2rem_+_env(safe-area-inset-top))]" finalFocus={resolveFinalFocus}>
                <SheetTitle>{translate("common.menu")}</SheetTitle>
                {children}
            </SheetContent>
        </Sheet>
    );
};

export { MobileMenu };
