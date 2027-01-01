import { ArrowDownIcon, RotateCwIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { isPullArmed, pullOffset, shouldClaimPull, shouldYieldToScroll } from "../lib/pullToRefresh";
import { openOverlaySelector, restingOffsetPx } from "../lib/swipe";
import { cn } from "../lib/utils";
import { desktopLayout } from "../hooks/useSearch";

const singleTouch = 1;
const firstTouch = 0;
const topScrollPx = 0;

const iconClass = (active: boolean): string =>
    cn(
        "absolute inset-0 size-5 transition-[opacity,rotate,scale] duration-200 ease-out motion-reduce:transition-none",
        active ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-50 opacity-0"
    );

const findTouch = (touches: TouchList, identifier: number): Touch | null =>
    Array.from(touches).find((touch) => touch.identifier === identifier) ?? null;

interface PullToRefreshProps {
    children: ReactNode;
    disabled?: boolean;
    onRefresh: () => void;
}

interface PullState {
    armed: boolean;
    dragging: boolean;
    offsetPx: number;
}

interface PullGesture {
    claimed: boolean;
    identifier: number;
    offset: number;
    startX: number;
    startY: number;
}

interface PullBinding {
    isDisabled: () => boolean;
    onRefresh: () => void;
    setState: (state: PullState) => void;
}

const idlePullState: PullState = {
    armed: false,
    dragging: false,
    offsetPx: restingOffsetPx
};

const isHeaderTarget = (target: EventTarget | null): boolean =>
    target instanceof Element && target.closest("[data-app-header]") !== null;

const cancelForOverlay = (finish: (cancelled: boolean) => void): boolean => {
    if (document.querySelector(openOverlaySelector) === null) return false;

    finish(true);

    return true;
};

const canStartPull = (event: TouchEvent, disabled: boolean): boolean => {
    if (disabled || window.matchMedia(desktopLayout).matches) return false;
    if (isHeaderTarget(event.target)) return false;
    if (document.documentElement.dataset["zoomed"] === "true" || window.scrollY > topScrollPx) return false;

    return document.querySelector(openOverlaySelector) === null;
};

const attachPullToRefresh = ({ isDisabled, onRefresh, setState }: PullBinding): (() => void) => {
    let gesture: PullGesture | null = null;

    const finish = (cancelled: boolean): void => {
        const current = gesture;
        gesture = null;

        if (!current?.claimed) return;

        const refresh = !cancelled && isPullArmed(current.offset);
        setState(idlePullState);

        if (refresh) {
            onRefresh();
        }
    };

    const onTouchStart = (event: TouchEvent): void => {
        if (event.touches.length !== singleTouch) {
            finish(true);

            return;
        }

        if (!canStartPull(event, isDisabled())) return;

        const touch = event.changedTouches.item(firstTouch);

        if (!touch) return;

        gesture = {
            claimed: false,
            identifier: touch.identifier,
            offset: restingOffsetPx,
            startX: touch.clientX,
            startY: touch.clientY
        };
    };

    const onTouchMove = (event: TouchEvent): void => {
        const current = gesture;

        if (!current) return;

        if (cancelForOverlay(finish)) return;

        const touch = findTouch(event.touches, current.identifier);

        if (!touch) return;

        const deltaX = touch.clientX - current.startX;
        const deltaY = touch.clientY - current.startY;

        if (!current.claimed) {
            if (!shouldClaimPull(deltaX, deltaY)) {
                if (window.scrollY > topScrollPx || shouldYieldToScroll(deltaX, deltaY)) {
                    gesture = null;
                }

                return;
            }

            current.claimed = true;
        }

        if (event.cancelable) {
            event.preventDefault();
        }

        const offsetPx = pullOffset(deltaY);
        current.offset = offsetPx;
        setState({
            armed: isPullArmed(offsetPx),
            dragging: true,
            offsetPx
        });
    };

    const onTouchEnd = (event: TouchEvent): void => {
        const current = gesture;

        if (!current || !findTouch(event.changedTouches, current.identifier)) return;

        finish(event.type === "touchcancel");
    };

    const controller = new AbortController();
    const { signal } = controller;

    document.addEventListener("touchstart", onTouchStart, { passive: true, signal });
    document.addEventListener("touchmove", onTouchMove, { passive: false, signal });
    document.addEventListener("touchend", onTouchEnd, { passive: true, signal });
    document.addEventListener("touchcancel", onTouchEnd, { passive: true, signal });

    return (): void => {
        controller.abort();
    };
};

const PullIndicator = ({ armed, dragging, offsetPx }: PullState): ReactNode => (
    <div
        aria-hidden="true"
        className={cn(
            "pointer-events-none absolute inset-x-0 top-0 flex items-center justify-center",
            !dragging && "transition-[height] duration-200 ease-out motion-reduce:transition-none",
            offsetPx === restingOffsetPx && "overflow-hidden"
        )}
        style={{ height: offsetPx }}
    >
        <span
            className={cn(
                "grid place-items-center transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none data-[hidden=true]:scale-25 data-[hidden=true]:opacity-0",
                armed ? "text-foreground" : "text-muted-foreground"
            )}
            data-hidden={offsetPx <= restingOffsetPx}
        >
            <span className="relative block size-5">
                <ArrowDownIcon aria-hidden="true" className={iconClass(!armed)} />
                <RotateCwIcon aria-hidden="true" className={iconClass(armed)} />
            </span>
        </span>
    </div>
);

const PullToRefresh = ({ children, disabled = false, onRefresh }: PullToRefreshProps): ReactNode => {
    const disabledRef = useRef(disabled);
    const onRefreshRef = useRef(onRefresh);
    const [state, setState] = useState<PullState>(idlePullState);

    useEffect(() => {
        disabledRef.current = disabled;
        onRefreshRef.current = onRefresh;
    });

    useEffect(
        () =>
            attachPullToRefresh({
                isDisabled: (): boolean => disabledRef.current,
                onRefresh: (): void => {
                    onRefreshRef.current();
                },
                setState
            }),
        []
    );

    return (
        <div className="relative" data-pull-to-refresh="">
            <PullIndicator {...state} />
            <div
                className={cn(
                    "transition-transform duration-200 ease-out motion-reduce:transition-none",
                    state.dragging && "transition-none"
                )}
                style={{
                    transform:
                        state.offsetPx === restingOffsetPx ? "none" : `translateY(${state.offsetPx.toString()}px)`
                }}
            >
                {children}
            </div>
        </div>
    );
};

export { PullToRefresh };
