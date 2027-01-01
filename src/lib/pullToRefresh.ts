const pullActivationPx = 8;
const pullResistance = 0.5;
const pullThresholdPx = 64;
const minimumPullPx = 0;

const shouldClaimPull = (deltaX: number, deltaY: number): boolean =>
    deltaY > pullActivationPx && Math.abs(deltaY) > Math.abs(deltaX);

const shouldYieldToScroll = (deltaX: number, deltaY: number): boolean =>
    Math.abs(deltaX) > pullActivationPx || deltaY < -pullActivationPx;

const pullOffset = (deltaY: number): number => Math.max(deltaY, minimumPullPx) * pullResistance;

const isPullArmed = (offsetPx: number): boolean => offsetPx >= pullThresholdPx;

export { isPullArmed, pullOffset, shouldClaimPull, shouldYieldToScroll };
