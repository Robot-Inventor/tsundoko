import { extractSharedUrls } from "./shareTarget";

const urlDragTypes = ["text/uri-list", "text/plain"] as const;

const isUrlDrag = (types: readonly string[]): boolean => urlDragTypes.some((type) => types.includes(type));

interface DropData {
    text: string;
    uriList: string;
}

const urlsFromDrop = ({ text, uriList }: DropData): URL[] => extractSharedUrls({ text, url: uriList });

const urlsFromPaste = (text: string): URL[] => extractSharedUrls({ text });

export { isUrlDrag, urlsFromDrop, urlsFromPaste };
