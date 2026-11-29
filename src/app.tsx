import { appToastManager, toastTimeoutMs } from "./lib/appToast";
import { LocaleProvider } from "./components/LocaleProvider";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { RouterProvider } from "@tanstack/react-router";
import { Toaster } from "./components/ui/toast";
import { queryClient } from "./lib/queryClient";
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
