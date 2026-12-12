import { type ErrorCode, isErrorCode } from "./errorCodes";
import { t as translate } from "i18next";
import { type } from "arktype";

const apiErrorBody = type({
    error: {
        code: "string"
    }
});

const errorMessage = (code: ErrorCode): string => translate(`errors.${code}`);

const apiErrorCode = (body: unknown): string => {
    const parsed = apiErrorBody(body);

    return parsed instanceof type.errors ? "" : parsed.error.code;
};

const apiErrorMessage = (body: unknown, fallback: ErrorCode): string => {
    const code = apiErrorCode(body);

    return errorMessage(isErrorCode(code) ? code : fallback);
};

const authErrorMessage = (
    error: { code?: string | undefined; message?: string | undefined },
    fallback: ErrorCode
): string => {
    if (error.code && isErrorCode(error.code)) {
        return errorMessage(error.code);
    }

    return error.message?.length ? error.message : errorMessage(fallback);
};

export { apiErrorCode, apiErrorMessage, authErrorMessage, errorMessage };
