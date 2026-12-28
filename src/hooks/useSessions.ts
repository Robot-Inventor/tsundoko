import { type AsyncMutation, authClient, clearAuthState, idParam, queryKeys } from "../lib/client";
import { apiErrorMessage, authErrorMessage } from "../lib/i18n";
import { useEffect, useState } from "react";
import { meClient } from "../lib/tagClient";
import { signUpContextMarker } from "../lib/signUpContext";
import { type } from "arktype";
import { useInvalidatingMutation } from "./useAccount";
import { useLocale } from "./useLocale";
import { useMutation } from "@tanstack/react-query";
import { useValidatedApiQuery } from "./useValidatedApiQuery";

const noDelayMs = 0;

const useFreshSignIn = (deadlineIso: string): boolean => {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const timer = setTimeout(
            () => {
                setNow(Date.now());
            },
            Math.max(Date.parse(deadlineIso) - Date.now(), noDelayMs)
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

const useSessions = (): { error: string | null; sessions: SessionSummary[] | null } => {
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
        if (!(await meClient.api.sessions.others.$delete()).ok) throw new Error("Could not revoke the session.");
    });

const useRevokeSession = (): AsyncMutation<void, string> =>
    useInvalidatingMutation(queryKeys.sessions, async (id: string) => {
        if (!(await meClient.api.sessions[":id"].$delete(idParam(id))).ok) {
            throw new Error("Could not revoke the session.");
        }
    });

const useSignUp = (): AsyncMutation<void, { email: string; name: string }> => {
    const { locale } = useLocale();

    return useMutation({
        mutationFn: async ({ email, name }: { email: string; name: string }): Promise<void> => {
            const response = await fetch("/api/auth/sign-up-context", {
                body: JSON.stringify({ email, locale, name }),
                headers: {
                    "content-type": "application/json"
                },
                method: "POST"
            });

            if (!response.ok) {
                throw new Error(apiErrorMessage(await response.json().catch(() => null), "signUp.startFailed"));
            }

            const result = await authClient.passkey.addPasskey({ context: signUpContextMarker, createSession: true });

            if (result.error) throw new Error(authErrorMessage(result.error, "auth.signUpFailed"));

            clearAuthState();
        }
    });
};

export { useFreshSignIn, type SessionSummary, useSessions, useRevokeOtherSessions, useRevokeSession, useSignUp };
