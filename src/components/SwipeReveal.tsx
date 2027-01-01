import { collapseAnimationMs, exitAnimationMs, restingOffsetPx } from "../lib/swipe";
import type { ReactNode } from "react";
import type { SwipeTarget } from "../lib/swipeActions";
import { swipeRevealStyles } from "./swipeRevealStyles";

interface SwipeRevealProps {
    action: SwipeTarget | null;
    anchor: "left" | "right";
    collapsing: boolean;
    dragging: boolean;
    iconVisible: boolean;
    offsetPx: number;
    removing: boolean;
}

const SwipeReveal = ({
    action,
    anchor,
    collapsing,
    dragging,
    iconVisible,
    offsetPx,
    removing
}: SwipeRevealProps): ReactNode => {
    const revealActive = offsetPx !== restingOffsetPx || collapsing;

    if (action === null || !revealActive) return null;

    const style = swipeRevealStyles[action];

    return (
        <div
            aria-hidden="true"
            className={`absolute inset-y-0 flex items-center justify-center data-[removing=true]:opacity-0 ${style.backgroundClass} sm:rounded-xl`}
            data-removing={removing}
            style={{
                [anchor]: restingOffsetPx,
                transition: dragging
                    ? "none"
                    : `opacity ${collapseAnimationMs.toString()}ms ease-out, width ${exitAnimationMs.toString()}ms ease-out`,
                width: Math.abs(offsetPx)
            }}
        >
            {/* Fades and grows past the threshold, reverses below it. Tailwind v4's scale
                utilities animate the standalone scale property, not transform. */}
            <span
                className="grid place-items-center text-white transition-[opacity,scale] duration-200 ease-out data-[hidden=true]:scale-25 data-[hidden=true]:opacity-0"
                data-hidden={!iconVisible}
            >
                <style.icon aria-hidden="true" className="size-7" />
            </span>
        </div>
    );
};

export { SwipeReveal };
