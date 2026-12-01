const overlayDuration = "duration-250";
const overlayTransition = `${overlayDuration} ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none`;

const overlayBackdropClass = `fixed inset-0 z-50 bg-black/10 transition-[background-color,backdrop-filter] ${overlayTransition} supports-backdrop-filter:backdrop-blur-xs supports-backdrop-filter:data-starting-style:backdrop-blur-[0px] supports-backdrop-filter:data-ending-style:backdrop-blur-[0px] data-starting-style:bg-black/0 data-ending-style:bg-black/0`;

export { overlayBackdropClass, overlayDuration, overlayTransition };
