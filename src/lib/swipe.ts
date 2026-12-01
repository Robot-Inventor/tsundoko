// The card's slide-out/return duration and the offset the card rests at, shared by the swipe
// gesture (BookmarkListItem) and its reveal background (SwipeReveal).
const exitAnimationMs = 200;
const restingOffsetPx = 0;

// Touch-only gestures are the row swipe and the empty-space menu swipe; pointer devices use buttons.
const touchPointerType = "touch";

// Base UI unmounts overlays on close, so any match means a modal currently owns the screen.
// Shared by the gestures that must not fight an open sheet, drawer or dialog.
const openOverlaySelector = '[data-slot="sheet-viewport"], [data-slot="drawer-viewport"], [data-slot="dialog-content"]';

export { exitAnimationMs, openOverlaySelector, restingOffsetPx, touchPointerType };
