interface PasskeySummary {
    createdAt: string | null;
    id: string;
    lastUsedAt: string | null;
    name: string;
}

interface PasskeyError {
    code: string;
    message: string;
}

const minimumPasskeysForDeletion = 2;

const toPasskeyError = (error: { code?: string | undefined; message?: string | undefined }): PasskeyError => ({
    code: error.code ?? "",
    message: error.message ?? ""
});

export { minimumPasskeysForDeletion, type PasskeyError, type PasskeySummary, toPasskeyError };
