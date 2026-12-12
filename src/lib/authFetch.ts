import { clearAuthState } from "./authClient";
import { httpStatus } from "./httpStatus";

let onUnauthorized: (() => void) | null = null;

const setUnauthorizedHandler = (handler: () => void): void => {
    onUnauthorized = handler;
};

const authFetch: typeof fetch = async (input, init) => {
    const response = await fetch(input, init);

    if (response.status === httpStatus.unauthorized) {
        clearAuthState();
        onUnauthorized?.();
    }

    return response;
};

const idParam = (id: string): { param: { id: string } } => ({
    param: {
        id
    }
});

export { authFetch, idParam, setUnauthorizedHandler };
