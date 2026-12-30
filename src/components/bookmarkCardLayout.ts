const cardLayoutClass =
    "relative flex h-23 flex-row gap-3 overflow-visible rounded-none bg-transparent shadow-none ring-0 sm:h-full sm:flex-col sm:gap-4 sm:overflow-hidden sm:rounded-xl sm:border sm:border-foreground/10 sm:bg-card sm:shadow-xs";

const thumbnailLayoutClass =
    "relative w-2/5 shrink-0 self-stretch overflow-hidden rounded-lg sm:w-full sm:rounded-none";

const contentLayoutClass = "flex min-w-0 flex-1 flex-col gap-2 sm:gap-4";

const headerLayoutClass = "flex flex-col px-0 sm:px-4 sm:min-h-[8.75rem]";

const footerLayoutClass = "mt-auto border-t-0 bg-transparent p-0 sm:border-t sm:p-4";

export { cardLayoutClass, contentLayoutClass, footerLayoutClass, headerLayoutClass, thumbnailLayoutClass };
