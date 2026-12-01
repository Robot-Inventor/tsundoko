// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.
const parseSearchQuery = (search: Record<string, unknown>): { q?: string } => {
    const raw = search["q"];
    const trimmed = typeof raw === "string" ? raw.trim() : "";

    if (!trimmed) {
        return {};
    }

    return {
        q: trimmed
    };
};

export { parseSearchQuery };
