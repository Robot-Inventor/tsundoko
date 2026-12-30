import { type AsyncMutation, authClient } from "../lib/client";
import { type SessionSummary, revokeOtherSessionsRequest, revokeSessionRequest, sessionsQuery } from "../lib/queries";
import { apiErrorMessage, authErrorMessage } from "../lib/i18n";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../lib/query";
import { signUpContextMarker } from "../lib/signUpContext";
import { useInvalidatingMutation } from "./useAccount";
import { useLocale } from "./useLocale";
import { useTranslation } from "react-i18next";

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

const useSessions = (): { error: string | null; sessions: SessionSummary[] | null } => {
    const { data, isError } = useQuery(sessionsQuery);
    const { t: translate } = useTranslation();

    return {
        error: isError ? translate("errors.session.loadFailed") : null,
        sessions: data ?? null
    };
};

const useRevokeOtherSessions = (): AsyncMutation<void, void> =>
    useInvalidatingMutation(queryKeys.sessions, async () => {
        if (!(await revokeOtherSessionsRequest()).ok) throw new Error("Could not revoke the session.");
    });

const useRevokeSession = (): AsyncMutation<void, string> =>
    useInvalidatingMutation(queryKeys.sessions, async (id: string) => {
        if (!(await revokeSessionRequest(id)).ok) {
            throw new Error("Could not revoke the session.");
        }
    });

const useSignUp = (): AsyncMutation<void, { email: string; name: string }> => {
    const { locale } = useLocale();
    const queryClient = useQueryClient();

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

            queryClient.clear();
        }
    });
};

export { useFreshSignIn, type SessionSummary, useSessions, useRevokeOtherSessions, useRevokeSession, useSignUp };
