import type { AsyncMutation } from "../lib/mutationTypes";
import { errorMessage } from "../lib/errorMessage";
import { idParam } from "../lib/authFetch";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { type } from "arktype";
import { useInvalidatingMutation } from "./useInvalidatingMutation";
import { useQuery } from "@tanstack/react-query";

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

const fetchSessions = async (): Promise<SessionSummary[]> => {
    const response: Response = await meClient.api.sessions.$get();

    if (!response.ok) {
        throw new Error("Could not load sessions.");
    }

    const parsed = sessionList((await response.json()) as unknown);

    if (parsed instanceof type.errors) {
        throw new Error("Could not load sessions.");
    }

    return parsed;
};

const useSessions = (): UseSessionsResult => {
    const { data: sessions, isError } = useQuery({ queryFn: fetchSessions, queryKey: queryKeys.sessions });

    return {
        error: isError ? errorMessage("session.loadFailed") : null,
        sessions: sessions ?? null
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
