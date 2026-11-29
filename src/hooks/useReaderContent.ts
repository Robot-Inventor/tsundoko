import { type ReaderContent, loadReaderContent } from "../lib/readerContent";
import { queryKeys } from "../lib/queryKeys";
import { useQuery } from "@tanstack/react-query";

// A null id means the reader is not mounted; the route loader primes the same key before then.
const useReaderContent = (id: string | null): ReaderContent | null | undefined =>
    useQuery({
        enabled: id !== null,
        queryFn: () => loadReaderContent(id ?? ""),
        queryKey: queryKeys.bookmarkContent(id ?? "")
    }).data;

export { useReaderContent };
