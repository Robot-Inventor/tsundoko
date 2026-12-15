import { millisecondsPerSecond, secondsPerMinute } from "./durations";
import { QueryClient } from "@tanstack/react-query";

const staleMinutes = 30;
const minutesPerHour = 60;
const hoursPerDay = 24;
const staleTimeMs = staleMinutes * secondsPerMinute * millisecondsPerSecond;
const longCacheTimeMs = hoursPerDay * minutesPerHour * secondsPerMinute * millisecondsPerSecond;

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
