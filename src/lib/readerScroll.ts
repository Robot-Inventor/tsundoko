// Offsets live in memory only for the current reader session: leaving the reader forgets them all.
const scrollOffsets = new Map<string, number>();
const topOffset = 0;

const getReaderScrollOffset = (bookmarkId: string | null): number =>
    bookmarkId === null ? topOffset : (scrollOffsets.get(bookmarkId) ?? topOffset);

const saveReaderScrollOffset = (bookmarkId: string, offset: number): void => {
    scrollOffsets.set(bookmarkId, offset);
};

const clearReaderScrollOffsets = (): void => {
    scrollOffsets.clear();
};

export { clearReaderScrollOffsets, getReaderScrollOffset, saveReaderScrollOffset };
