import { QueryClient } from "@tanstack/react-query";

const millisecondsPerSecond = 1000;
const secondsPerMinute = 60;
const staleMinutes = 30;
const hoursPerDay = 24;
const staleTimeMs = staleMinutes * secondsPerMinute * millisecondsPerSecond;
// List and account data must survive a long reader session, not just the stale window: the router
// needs the full page height when the list remounts.
const longCacheTimeMs = hoursPerDay * secondsPerMinute * secondsPerMinute * millisecondsPerSecond;

// Cached list data stays readable while a background refetch runs. That keeps the page height
// stable when a reader navigation unmounts and remounts a list, which is what lets the router
// restore the previous scroll position.
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            // An unmounted list must outlive the reader session; otherwise the router restores
            // scroll against a skeleton and the user lands at the top again.
            gcTime: staleTimeMs,
            refetchOnWindowFocus: false,
            retry: 1,
            staleTime: staleTimeMs
        }
    }
});

export { longCacheTimeMs, queryClient };
