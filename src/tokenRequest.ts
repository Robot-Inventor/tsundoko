import { tokenPermissions } from "./lib/tokenPermissions";
import { type } from "arktype";

const maxTokenNameLength = 32;
const maxTokenExpiryDays = 365;
const defaultTokenExpiryDays = 90;
const minimumTokenNameLength = 1;
const minimumTokenExpiryDays = 1;

const createTokenRequest = type({
    expiresInDays: type("number.integer")
        .atLeast(minimumTokenExpiryDays)
        .atMost(maxTokenExpiryDays)
        .or("null")
        .default(defaultTokenExpiryDays),
    name: type("string.trim").to(type("string").atLeastLength(minimumTokenNameLength).atMostLength(maxTokenNameLength)),
    permissions: tokenPermissions
});

type ParsedTokenRequest = typeof createTokenRequest.infer;

const parseTokenRequest = (body: unknown): ParsedTokenRequest | null => {
    const parsed = createTokenRequest(body);

    return parsed instanceof type.errors ? null : parsed;
};

export { parseTokenRequest };
