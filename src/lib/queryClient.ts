import { QueryClient } from "@tanstack/react-query";
import { staleTimeMs } from "./query";

const createQueryClient = (): QueryClient =>
    new QueryClient({
        defaultOptions: {
            queries: {
                gcTime: staleTimeMs,
                refetchOnWindowFocus: false,
                retry: 1,
                staleTime: staleTimeMs
            }
        }
    });

export { createQueryClient };
