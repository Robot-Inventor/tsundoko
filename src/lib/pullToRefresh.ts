import { restingOffsetPx } from "./swipe";

const pullActivationPx = 8;
const pullResistance = 0.5;
const pullThresholdPx = 64;
const minimumPullPx = 0;

const contentSelector = "button, a, ul, ol, p, img, input, textarea, select, [data-swipe-zone]";

interface PullMetrics {
    baseGapPx: number;
    layoutDeltaPx: number;
}

const shouldClaimPull = (deltaX: number, deltaY: number): boolean =>
    deltaY > pullActivationPx && Math.abs(deltaY) > Math.abs(deltaX);

const shouldYieldToScroll = (deltaX: number, deltaY: number): boolean =>
    Math.abs(deltaX) > pullActivationPx || deltaY < -pullActivationPx;

const pullOffset = (deltaY: number): number => Math.max(deltaY, minimumPullPx) * pullResistance;

const isPullArmed = (offsetPx: number): boolean => offsetPx >= pullThresholdPx;

const getContentTop = (element: Element): number => {
    let top = Number.POSITIVE_INFINITY;

    for (const child of element.children) {
        const style = getComputedStyle(child);
        const ignored = style.display === "none" || style.visibility === "hidden";
        const fixed = style.position === "absolute" || style.position === "fixed";

        if (!ignored && !fixed) {
            const rect = child.getBoundingClientRect();

            if (rect.width !== restingOffsetPx && rect.height !== restingOffsetPx) {
                top = Math.min(top, rect.top);
            }
        }
    }

    return Number.isFinite(top) ? top : element.getBoundingClientRect().top;
};

const getVisibleContentTop = (root: HTMLElement): number => {
    let top = Number.POSITIVE_INFINITY;

    for (const element of root.querySelectorAll(contentSelector)) {
        const style = getComputedStyle(element);
        const ignored = style.display === "none" || style.visibility === "hidden";
        const fixed = style.position === "absolute" || style.position === "fixed";

        if (!ignored && !fixed) {
            const rect = element.getBoundingClientRect();
            const visible = rect.width !== restingOffsetPx && rect.height !== restingOffsetPx;
            const aboveCurrent = rect.top < top;

            if (visible && aboveCurrent) {
                top = Math.min(top, getContentTop(element));
            }
        }
    }

    return Number.isFinite(top) ? top : root.getBoundingClientRect().top;
};

const measurePullMetrics = (wrapper: HTMLDivElement | null): PullMetrics => {
    if (!wrapper) {
        return {
            baseGapPx: restingOffsetPx,
            layoutDeltaPx: restingOffsetPx
        };
    }

    const wrapperTop = wrapper.getBoundingClientRect().top;
    const headerBottom = document.querySelector("[data-app-header]")?.getBoundingClientRect().bottom ?? restingOffsetPx;
    const visibleTop = getVisibleContentTop(wrapper);

    return {
        baseGapPx: Math.max(visibleTop - headerBottom, restingOffsetPx),
        layoutDeltaPx: wrapperTop - headerBottom
    };
};

export { isPullArmed, measurePullMetrics, type PullMetrics, pullOffset, shouldClaimPull, shouldYieldToScroll };
