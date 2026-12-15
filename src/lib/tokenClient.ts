import { type TokenPermissions, tokenPermissions } from "./tokenPermissions";
import { apiErrorCode } from "./errorMessage";
import { httpStatus } from "./httpStatus";
import { type } from "arktype";

class TokenRequestError extends Error {
    public readonly code: string;

    public constructor(code: string) {
        super("Token request failed.");
        this.code = code;
    }
}

const apiToken = type({
    createdAt: "string",
    expiresAt: "string | null",
    id: "string",
    lastRequest: "string | null",
    name: "string | null",
    permissions: tokenPermissions,
    start: "string | null"
});

const apiTokenList = apiToken.array();

const createdApiToken = apiToken.and({ token: "string" });

type ApiToken = typeof apiToken.infer;

type CreatedApiToken = typeof createdApiToken.infer;

interface CreateTokenRequest {
    expiresInDays: number | null;
    name: string;
    permissions: TokenPermissions;
}

const request = async (input: string, init?: RequestInit): Promise<unknown> => {
    const response = await fetch(input, init);

    if (!response.ok) {
        throw new TokenRequestError(apiErrorCode(await response.json().catch(() => null)));
    }

    return response.status === httpStatus.noContent ? null : response.json();
};

const parseOrThrow = <TParsed>(parsed: TParsed | type.errors, message: string): TParsed => {
    if (parsed instanceof type.errors) {
        throw new Error(message);
    }

    return parsed;
};

const listTokens = async (): Promise<ApiToken[]> =>
    parseOrThrow(apiTokenList(await request("/api/tokens")), "Invalid token list.");

const createToken = async ({ expiresInDays, name, permissions }: CreateTokenRequest): Promise<CreatedApiToken> =>
    parseOrThrow(
        createdApiToken(
            await request("/api/tokens", {
                body: JSON.stringify({ expiresInDays, name, permissions }),
                headers: {
                    "content-type": "application/json"
                },
                method: "POST"
            })
        ),
        "Invalid token response."
    );

const deleteToken = async (id: string): Promise<void> => {
    await request(`/api/tokens/${encodeURIComponent(id)}`, { method: "DELETE" });
};

export {
    TokenRequestError,
    type ApiToken,
    type CreateTokenRequest,
    type CreatedApiToken,
    createToken,
    deleteToken,
    listTokens
};
