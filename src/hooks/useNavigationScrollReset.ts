import { useCallback, useEffect, useRef } from "react";
import { useLocation, useRouterState } from "@tanstack/react-router";

interface NavigationScrollReset {
    onCloseComplete: () => void;
    onNavigate: () => void;
    onOpen: () => void;
}

const useNavigationScrollReset = (): NavigationScrollReset => {
    const pendingHref = useLocation({ select: (location) => location.href });
    const resolvedHref = useRouterState({
        select: (state) => (state.resolvedLocation ?? state.location).href
    });

    const navigationStartHref = useRef<string | null>(null);
    const overlayClosed = useRef(false);

    const finishNavigationScrollReset = useCallback((): void => {
        const startHref = navigationStartHref.current;
        if (startHref === null) return;

        const ready = overlayClosed.current && resolvedHref !== startHref;
        if (!ready) return;

        navigationStartHref.current = null;
        window.scrollTo({ behavior: "instant", top: 0 });
    }, [resolvedHref]);

    useEffect(finishNavigationScrollReset, [finishNavigationScrollReset]);

    const onOpen = (): void => {
        overlayClosed.current = false;
    };

    const onNavigate = (): void => {
        navigationStartHref.current = resolvedHref;
        overlayClosed.current = false;
    };

    const onCloseComplete = (): void => {
        overlayClosed.current = true;

        if (navigationStartHref.current === pendingHref) {
            navigationStartHref.current = null;

            return;
        }

        finishNavigationScrollReset();
    };

    return {
        onCloseComplete,
        onNavigate,
        onOpen
    };
};

export { useNavigationScrollReset };
