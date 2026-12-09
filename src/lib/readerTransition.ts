// The id of the article whose card pairs with the reader pane during open/close view transitions
// (surface, title, and thumbnail are captured as separate morph groups; see index.css).
let sourceBookmarkId: string | null = null;

// The click marks its card right away so the pairing exists when the router captures the old view;
// the remembered id re-marks the card when the remounted list renders inside the close transition.
const markReaderTransitionSource = (bookmarkId: string): void => {
    sourceBookmarkId = bookmarkId;
};

// Read during render: the mark is only consumed by the next render (the list remounting on close).
const isReaderTransitionSource = (bookmarkId: string): boolean => sourceBookmarkId === bookmarkId;

export { isReaderTransitionSource, markReaderTransitionSource };
