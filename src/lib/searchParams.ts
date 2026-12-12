// URLSearchParams string semantics, shared with the server-side share gate. TanStack Router's
// default parser coerces "1" to 1 and duplicate keys to arrays, so the client never matched
// the server's `confirm === "1"` check and could auto-add shares without confirmation.
const parseSearch = (search: string): Record<string, string> => {
    const query: Record<string, string> = {};

    for (const [key, value] of new URLSearchParams(search)) {
        if (!Object.hasOwn(query, key)) {
            query[key] = value;
        }
    }

    return query;
};

const stringifySearch = (search: Record<string, string | undefined>): string => {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(search)) {
        if (typeof value === "string") {
            params.set(key, value);
        }
    }

    const encoded = params.toString();

    return encoded ? `?${encoded}` : "";
};

export { parseSearch, stringifySearch };
