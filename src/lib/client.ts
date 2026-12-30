import { type ToastManager, Toast as ToastPrimitive } from "@base-ui/react/toast";
import type { QueryClient } from "@tanstack/react-query";
import { createAuthClient } from "better-auth/react";
import { invalidatePendingShares } from "./share";
import { passkeyClient } from "@better-auth/passkey/client";

interface AsyncMutation<TData, TVariables> {
    isPending: boolean;
    mutateAsync: (variables: TVariables) => Promise<TData>;
}

const toastTimeoutMs = 5000;

const appToastManager: ToastManager = ToastPrimitive.createToastManager();

const notifyError = (title: string, id?: string): void => {
    appToastManager.add({ id, title, type: "error" });
};

const notifyInfo = (title: string): void => {
    appToastManager.add({ title, type: "info" });
};

const notifySuccess = (title: string): void => {
    appToastManager.add({ title, type: "success" });
};

const subscribeOnlineStatus = (onChange: (online: boolean) => void): (() => void) => {
    const controller = new AbortController();
    const handler = (): void => {
        onChange(navigator.onLine);
    };

    window.addEventListener("online", handler, { signal: controller.signal });
    window.addEventListener("offline", handler, { signal: controller.signal });

    return (): void => {
        controller.abort();
    };
};

const authClient = createAuthClient({
    plugins: [passkeyClient()]
});

const signOut = async (queryClient: QueryClient): Promise<void> => {
    await authClient.signOut();
    queryClient.clear();
    invalidatePendingShares();
};

export {
    type AsyncMutation,
    appToastManager,
    authClient,
    notifyError,
    notifyInfo,
    notifySuccess,
    signOut,
    subscribeOnlineStatus,
    toastTimeoutMs
};
