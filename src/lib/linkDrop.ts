import { extractSharedUrls } from "./shareTarget";

const urlDragTypes = ["text/uri-list", "text/plain"] as const;

// A data transfer only exposes its types before the drop, so the drag overlay is gated on the
// same check the drop itself will read.
const isUrlDrag = (types: readonly string[]): boolean => urlDragTypes.some((type) => types.includes(type));

interface DropData {
    text: string;
    uriList: string;
}

// A dragged tab or link carries its target in "text/uri-list"; dragged text only has "text/plain".
// The uri-list wins when both mention a URL so a tab drag does not also pick up the page's text.
const urlsFromDrop = ({ text, uriList }: DropData): URL[] => extractSharedUrls({ text, url: uriList });

const urlsFromPaste = (text: string): URL[] => extractSharedUrls({ text });

export { isUrlDrag, urlsFromDrop, urlsFromPaste };
