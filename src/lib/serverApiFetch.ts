import { appendResponseHeader, getRequest } from "@tanstack/react-start/server";
import { apiApp } from "../apiApp";

const requestInitFrom = (input: RequestInfo | URL, init: RequestInit | undefined): RequestInit => {
    const base: RequestInit =
        input instanceof Request
            ? {
                  body: input.body,
                  method: input.method
              }
            : {};

    return {
        ...base,
        ...init
    };
};

const inputUrlOf = (input: RequestInfo | URL): string => {
    if (typeof input === "string") return input;
    if (input instanceof URL) return input.href;

    return input.url;
};

const serverApiFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const original = getRequest();
    const url = new URL(inputUrlOf(input), original.url);
    const inputInit = requestInitFrom(input, init);
    const headers = new Headers(original.headers);

    if (input instanceof Request) {
        input.headers.forEach((value, key) => {
            headers.set(key, value);
        });
    }

    new Headers(init?.headers).forEach((value, key) => {
        headers.set(key, value);
    });

    const response = await apiApp.fetch(
        new Request(url, {
            ...inputInit,
            headers
        })
    );

    for (const cookie of response.headers.getSetCookie()) {
        appendResponseHeader("set-cookie", cookie);
    }

    return response;
};

export { serverApiFetch };
