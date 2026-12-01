import { QueryClient } from "@tanstack/react-query";

const millisecondsPerSecond = 1000;
const secondsPerMinute = 60;
const staleMinutes = 30;
const hoursPerDay = 24;
const staleTimeMs = staleMinutes * secondsPerMinute * millisecondsPerSecond;
const longCacheTimeMs = hoursPerDay * secondsPerMinute * secondsPerMinute * millisecondsPerSecond;

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            gcTime: staleTimeMs,
            refetchOnWindowFocus: false,
            retry: 1,
            staleTime: staleTimeMs
        }
    }
});

export { longCacheTimeMs, queryClient };
