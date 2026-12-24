import { QueryClient, type QueryKey } from "@tanstack/react-query";
import { type ToastManager, Toast as ToastPrimitive } from "@base-ui/react/toast";
import { httpStatus, millisecondsPerSecond, secondsPerMinute } from "./http";
import { readingTimeValues, sortByValues } from "./bookmark";
import { createAuthClient } from "better-auth/react";
import { invalidatePendingShares } from "./share";
import { passkeyClient } from "@better-auth/passkey/client";
import { type } from "arktype";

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

const listFilterSchema = type({
    query: "string",
    readingTime: type.enumerated(...readingTimeValues).or("null"),
    scope: "'active' | 'archived'",
    sortBy: type.enumerated(...sortByValues),
    tag: "string"
});

type BookmarkListKeyFilter = typeof listFilterSchema.infer;

const lastKeyPart = -1;

const queryKeys = {
    account: ["account"] as const,
    auth: ["auth"] as const,
    bookmarkContent: (id: string) => [...queryKeys.bookmarkContents, id] as const,
    bookmarkContents: ["bookmarks", "content"] as const,
    bookmarkList: (filter: BookmarkListKeyFilter) => [...queryKeys.bookmarkLists, filter] as const,
    bookmarkLists: ["bookmarks", "list"] as const,
    passkeys: ["passkeys"] as const,
    relatedBookmarkList: (id: string) => ["bookmarks", "related", id] as const,
    sessions: ["sessions"] as const,
    tagRules: (id: string) => ["tags", "rules", id] as const,
    tags: ["tags"] as const,
    tokens: ["tokens"] as const
} as const;

const parseBookmarkListFilter = (key: QueryKey): BookmarkListKeyFilter | null => {
    const parsed = listFilterSchema(key.at(lastKeyPart));

    return parsed instanceof type.errors ? null : parsed;
};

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
    const handler = (): void => {
        onChange(navigator.onLine);
    };

    window.addEventListener("online", handler);
    window.addEventListener("offline", handler);

    return (): void => {
        window.removeEventListener("online", handler);
        window.removeEventListener("offline", handler);
    };
};

interface AsyncMutation<TData, TVariables> {
    isPending: boolean;
    mutateAsync: (variables: TVariables) => Promise<TData>;
}

const clearAuthState = (): void => {
    queryClient.clear();
};

let onUnauthorized: (() => void) | null = null;

const setUnauthorizedHandler = (handler: () => void): void => {
    onUnauthorized = handler;
};

const authFetch: typeof fetch = async (input, init) => {
    const response = await fetch(input, init);

    if (response.status === httpStatus.unauthorized) {
        clearAuthState();
        onUnauthorized?.();
    }

    return response;
};

const idParam = (id: string): { param: { id: string } } => ({
    param: {
        id
    }
});

const authClient = createAuthClient({
    plugins: [passkeyClient()]
});

const authStatus = type({
    needsSetup: "boolean",
    signupEnabled: "boolean"
});

type AuthStatus = typeof authStatus.infer;

interface AuthState extends AuthStatus {
    signedIn: boolean;
}

const loadAuthState = async (): Promise<AuthState> => {
    const response = await fetch("/api/auth/status");

    if (!response.ok) {
        throw new Error("Could not load the authentication state.");
    }

    const status = authStatus(await response.json());

    if (status instanceof type.errors) {
        throw new Error("Could not load the authentication state.");
    }

    const session = await authClient.getSession();

    return {
        needsSetup: status.needsSetup,
        signedIn: Boolean(session.data?.session),
        signupEnabled: status.signupEnabled
    };
};

const getAuthState = (): Promise<AuthState> =>
    queryClient.query({
        queryFn: loadAuthState,
        queryKey: queryKeys.auth
    });

const signOut = async (): Promise<void> => {
    await authClient.signOut();
    clearAuthState();
    invalidatePendingShares();
};

export {
    type AsyncMutation,
    appToastManager,
    authClient,
    authFetch,
    type AuthState,
    type BookmarkListKeyFilter,
    clearAuthState,
    getAuthState,
    idParam,
    longCacheTimeMs,
    notifyError,
    notifyInfo,
    notifySuccess,
    parseBookmarkListFilter,
    queryClient,
    queryKeys,
    setUnauthorizedHandler,
    signOut,
    subscribeOnlineStatus,
    toastTimeoutMs
};
