import { type AsyncMutation, authClient, clearAuthState, idParam, queryKeys } from "../lib/client";
import { apiErrorMessage, authErrorMessage } from "../lib/i18n";
import { useEffect, useState } from "react";
import { meClient } from "../lib/tagClient";
import { signupContextMarker } from "../lib/signupContext";
import { type } from "arktype";
import { useInvalidatingMutation } from "./useAccount";
import { useLocale } from "./useLocale";
import { useMutation } from "@tanstack/react-query";
import { useValidatedApiQuery } from "./useValidatedApiQuery";

const noDelayMs = 0;

const useFreshSignIn = (deadlineIso: string): boolean => {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const remaining = Date.parse(deadlineIso) - Date.now();
        const timer = setTimeout(
            () => {
                setNow(Date.now());
            },
            Math.max(remaining, noDelayMs)
        );

        return (): void => {
            clearTimeout(timer);
        };
    }, [deadlineIso]);

    return now < Date.parse(deadlineIso);
};

const sessionSummary = type({
    createdAt: "string",
    current: "boolean",
    id: "string",
    ipAddress: "string | null",
    updatedAt: "string",
    userAgent: "string | null"
});

const sessionList = sessionSummary.array();

type SessionSummary = typeof sessionSummary.infer;

interface UseSessionsResult {
    error: string | null;
    sessions: SessionSummary[] | null;
}

const useSessions = (): UseSessionsResult => {
    const { data, error } = useValidatedApiQuery({
        errorCode: "session.loadFailed",
        queryKey: queryKeys.sessions,
        request: () => meClient.api.sessions.$get(),
        schema: sessionList
    });

    return {
        error,
        sessions: data
    };
};

const useRevokeOtherSessions = (): AsyncMutation<void, void> =>
    useInvalidatingMutation(queryKeys.sessions, async () => {
        const response = await meClient.api.sessions.others.$delete();

        if (!response.ok) {
            throw new Error("Could not revoke the session.");
        }
    });

const useRevokeSession = (): AsyncMutation<void, string> =>
    useInvalidatingMutation(queryKeys.sessions, async (id: string) => {
        const response = await meClient.api.sessions[":id"].$delete(idParam(id));

        if (!response.ok) {
            throw new Error("Could not revoke the session.");
        }
    });

type SignupContextResult = { kind: "error"; message: string } | { kind: "ready" };

const requestSignupContext = async (email: string, locale: "ja" | "en", name: string): Promise<SignupContextResult> => {
    const response = await fetch("/api/auth/signup-context", {
        body: JSON.stringify({ email, locale, name }),
        headers: {
            "content-type": "application/json"
        },
        method: "POST"
    });

    return response.ok
        ? {
              kind: "ready"
          }
        : {
              kind: "error",
              message: apiErrorMessage(await response.json().catch(() => null), "signup.startFailed")
          };
};

interface SignupInput {
    email: string;
    name: string;
}

const useSignup = (): AsyncMutation<void, SignupInput> => {
    const { locale } = useLocale();

    return useMutation({
        mutationFn: async ({ email, name }: SignupInput): Promise<void> => {
            const context = await requestSignupContext(email, locale, name);

            if (context.kind === "error") {
                throw new Error(context.message);
            }

            const result = await authClient.passkey.addPasskey({
                context: signupContextMarker,
                createSession: true
            });

            if (result.error) {
                throw new Error(authErrorMessage(result.error, "auth.signupFailed"));
            }

            clearAuthState();
        }
    });
};

export { type SessionSummary, useFreshSignIn, useRevokeOtherSessions, useRevokeSession, useSessions, useSignup };
