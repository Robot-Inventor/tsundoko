import { openOverlaySelector, touchPointerType } from "../lib/swipe";
import { desktopLayout } from "./useSearch";
import { useEffect } from "react";

const swipeActivationPx = 32;

// Firefox responsive mode can report 1.0000001192092896 at its default scale.
const pinchZoomThreshold = 1.001;

// Elements that own the pointer stream: controls, bookmark rows and their skeletons, and toasts.
// Base UI dismisses a toast on a right/down swipe, so the menu must not claim that same gesture.
const gestureOwnerSelector =
    'a, button, label, summary, input, textarea, select, [contenteditable], [role="button"], [role="checkbox"], [role="link"], [role="menuitem"], [role="option"], [role="switch"], [role="tab"], [data-swipe-zone], [data-slot="toast"]';

// The touch-action rule that keeps horizontal pans for the gesture also blocks panning a zoomed
// page. Mark the document while zoomed so CSS can hand the pans back to the browser; the menu
// button still opens the menu. Zoom lives on the visual viewport, not in a media query.
const useZoomedPageMarker = (): void => {
    useEffect(() => {
        const viewport = window.visualViewport;

        if (viewport === null) {
            return;
        }

        const root = document.documentElement;
        const syncZoom = (): void => {
            root.dataset["zoomed"] = viewport.scale > pinchZoomThreshold ? "true" : "false";
        };

        syncZoom();
        viewport.addEventListener("resize", syncZoom);

        return (): void => {
            viewport.removeEventListener("resize", syncZoom);
            delete root.dataset["zoomed"];
        };
    }, []);
};

const useSwipeToOpenMenu = ({ enabled, onOpen }: { enabled: boolean; onOpen: () => void }): void => {
    useZoomedPageMarker();

    useEffect(() => {
        if (!enabled) {
            return;
        }

        let gesture: { pointerId: number; startX: number; startY: number } | null = null;
        const endGesture = (): void => {
            gesture = null;
        };

        const handlePointerDown = (event: PointerEvent): void => {
            const { target } = event;

            if (!event.isPrimary) {
                endGesture();

                return;
            }

            if (event.pointerType !== touchPointerType || window.matchMedia(desktopLayout).matches) {
                return;
            }

            if (!(target instanceof Element)) {
                return;
            }

            const ownsGesture = target.closest(gestureOwnerSelector) !== null;

            if (ownsGesture || document.querySelector(openOverlaySelector) !== null) {
                return;
            }

            gesture = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY
            };
        };

        const handlePointerMove = (event: PointerEvent): void => {
            if (gesture === null || event.pointerId !== gesture.pointerId) {
                return;
            }

            const deltaX = event.clientX - gesture.startX;
            const deltaY = event.clientY - gesture.startY;

            if (Math.abs(deltaY) > swipeActivationPx && Math.abs(deltaY) > Math.abs(deltaX)) {
                endGesture();

                return;
            }

            if (deltaX >= swipeActivationPx && deltaX > Math.abs(deltaY)) {
                endGesture();
                onOpen();
            }
        };

        const controller = new AbortController();
        const options = {
            signal: controller.signal
        } as const;

        document.addEventListener("pointerdown", handlePointerDown, options);
        document.addEventListener("pointermove", handlePointerMove, options);
        document.addEventListener("pointerup", endGesture, options);
        document.addEventListener("pointercancel", endGesture, options);

        return (): void => {
            controller.abort();
        };
    }, [enabled, onOpen]);
};

export { useSwipeToOpenMenu };
