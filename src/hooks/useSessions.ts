import type { AsyncMutation } from "../lib/mutationTypes";
import { idParam } from "../lib/authFetch";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { type } from "arktype";
import { useInvalidatingMutation } from "./useInvalidatingMutation";
import { useValidatedApiQuery } from "./useValidatedApiQuery";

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

export { type SessionSummary, useRevokeOtherSessions, useRevokeSession, useSessions };
