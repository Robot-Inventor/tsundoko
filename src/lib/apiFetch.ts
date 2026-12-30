import { createIsomorphicFn } from "@tanstack/react-start";
import { httpStatus } from "./http";

let onUnauthorized: (() => void) | null = null;

const setUnauthorizedHandler = (handler: () => void): void => {
    onUnauthorized = handler;
};

const clientFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const response = await fetch(input, init);

    if (response.status === httpStatus.unauthorized) {
        onUnauthorized?.();
    }

    return response;
};

const apiFetch = createIsomorphicFn()
    .server(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const { getRequest } = await import("@tanstack/react-start/server");

        try {
            getRequest();
        } catch {
            return clientFetch(input, init);
        }

        const { serverApiFetch } = await import("./serverApiFetch");

        return serverApiFetch(input, init);
    })
    .client(clientFetch);

export { apiFetch, setUnauthorizedHandler };
