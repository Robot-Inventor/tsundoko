import { ArrowDownIcon, RotateCwIcon } from "lucide-react";
import {
    type PullMetrics,
    isPullArmed,
    measurePullMetrics,
    pullOffset,
    shouldClaimPull,
    shouldYieldToScroll
} from "../lib/pullToRefresh";
import { type ReactNode, useEffect, useRef, useState } from "react";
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
    baseGapPx: number;
    dragging: boolean;
    layoutDeltaPx: number;
    offsetPx: number;
}

interface PullGesture extends PullMetrics {
    claimed: boolean;
    identifier: number;
    offset: number;
    startX: number;
    startY: number;
}

interface PullBinding {
    getContent: () => HTMLDivElement | null;
    isDisabled: () => boolean;
    onRefresh: () => void;
    setState: (state: PullState) => void;
}

const idlePullMetrics: PullMetrics = {
    baseGapPx: restingOffsetPx,
    layoutDeltaPx: restingOffsetPx
};

const idlePullState: PullState = {
    armed: false,
    ...idlePullMetrics,
    dragging: false,
    offsetPx: restingOffsetPx
};

const isHeaderTarget = (target: EventTarget | null): boolean =>
    target instanceof Element && target.closest("[data-app-header]") !== null;

const toPullState = (gesture: PullGesture, offsetPx: number): PullState => ({
    armed: isPullArmed(offsetPx),
    baseGapPx: gesture.baseGapPx,
    dragging: true,
    layoutDeltaPx: gesture.layoutDeltaPx,
    offsetPx
});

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

const attachPullToRefresh = ({ getContent, isDisabled, onRefresh, setState }: PullBinding): (() => void) => {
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
            ...idlePullMetrics,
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

            Object.assign(current, measurePullMetrics(getContent()));
            current.claimed = true;
        }

        if (event.cancelable) {
            event.preventDefault();
        }

        const offsetPx = pullOffset(deltaY);
        current.offset = offsetPx;
        setState(toPullState(current, offsetPx));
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

const PullIndicator = ({ armed, baseGapPx, dragging, layoutDeltaPx, offsetPx }: PullState): ReactNode => (
    <div
        aria-hidden="true"
        className={cn(
            "pointer-events-none absolute inset-x-0 flex items-center justify-center",
            !dragging && "transition-[height,top] duration-200 ease-out motion-reduce:transition-none",
            offsetPx === restingOffsetPx && "overflow-hidden"
        )}
        style={{
            height: offsetPx + baseGapPx,
            top: -(offsetPx + layoutDeltaPx)
        }}
    >
        <span
            className="grid place-items-center text-muted-foreground transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none data-[hidden=true]:scale-25 data-[hidden=true]:opacity-0"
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
    const contentRef = useRef<HTMLDivElement>(null);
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
                getContent: (): HTMLDivElement | null => contentRef.current,
                isDisabled: (): boolean => disabledRef.current,
                onRefresh: (): void => {
                    onRefreshRef.current();
                },
                setState
            }),
        []
    );

    return (
        <div data-pull-to-refresh="">
            <div
                className={cn(
                    "relative transition-[top] duration-200 ease-out motion-reduce:transition-none",
                    state.dragging && "transition-none"
                )}
                ref={contentRef}
                style={{ top: state.offsetPx }}
            >
                <PullIndicator {...state} />
                {children}
            </div>
        </div>
    );
};

export { PullToRefresh };
