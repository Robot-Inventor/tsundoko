import { appToastManager, queryClient, toastTimeoutMs } from "./lib/client";
import { LocaleProvider } from "./components/LocaleProvider";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { RouterProvider } from "@tanstack/react-router";
import { Toaster } from "./components/ui/toast";
import { router } from "./router";

const App = (): ReactNode => (
    <LocaleProvider>
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
            <Toaster timeout={toastTimeoutMs} toastManager={appToastManager} />
        </QueryClientProvider>
    </LocaleProvider>
);

export { App };
