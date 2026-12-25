import en from "../locales/en.json";
import { t as translate } from "i18next";
import { type } from "arktype";

type ErrorKey = keyof typeof en;
type ErrorCodeOf<K> = K extends `errors.${infer Code}` ? Code : never;
type ErrorCode = ErrorCodeOf<ErrorKey>;

const errorPrefix = "errors.";
const errorCodes = new Set<string>(
    (Object.keys(en) as ErrorKey[])
        .filter((key) => key.startsWith(errorPrefix))
        .map((key) => key.slice(errorPrefix.length))
);

const isErrorCode = (value: string): value is ErrorCode => errorCodes.has(value);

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

export { type ErrorCode, apiErrorCode, apiErrorMessage, authErrorMessage, errorMessage };
