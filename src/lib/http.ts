import { HTTPException } from "hono/http-exception";
import type { MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import en from "../locales/en.json";
import { type } from "arktype";
import { validator } from "hono/validator";

type ErrorKey = keyof typeof en;

type ErrorCodeOf<K> = K extends `errors.${infer Code}` ? Code : never;

type ErrorCode = ErrorCodeOf<ErrorKey>;

const isErrorCode = (value: string): value is ErrorCode => Object.hasOwn(en, `errors.${value}`);

const httpStatus = {
    badGateway: 502,
    badRequest: 400,
    conflict: 409,
    created: 201,
    forbidden: 403,
    found: 302,
    internalServerError: 500,
    movedPermanently: 301,
    noContent: 204,
    notFound: 404,
    ok: 200,
    payloadTooLarge: 413,
    permanentRedirect: 308,
    seeOther: 303,
    serviceUnavailable: 503,
    temporaryRedirect: 307,
    tooManyRequests: 429,
    unauthorized: 401,
    unsupportedMediaType: 415
} as const;

const secondsPerMinute = 60;
const minutesPerHour = 60;
const millisecondsPerSecond = 1000;
const hoursPerDay = 24;
const daysPerYear = 365;

const secondsPerYear = secondsPerMinute * minutesPerHour * hoursPerDay * daysPerYear;

interface ApiErrorBody {
    error: {
        code: ErrorCode;
        params?: Record<string, string | number> | undefined;
    };
}

const apiError = (code: ErrorCode, params?: Record<string, string | number>): ApiErrorBody => ({
    error: {
        code,
        params
    }
});

const orThrow = async <T>(code: ErrorCode, task: () => Promise<T>): Promise<T> => {
    try {
        return await task();
    } catch {
        throw new HTTPException(httpStatus.internalServerError, {
            res: Response.json(apiError(code))
        });
    }
};

const noStore: MiddlewareHandler = async (context, next) => {
    context.header("Cache-Control", "no-store");

    await next();
};

const defaultRequestBytes = 16_384;

const requestBodyLimit = (code: ErrorCode, maxBytes: number = defaultRequestBytes): MiddlewareHandler =>
    bodyLimit({
        maxSize: maxBytes,
        onError: (context) => context.json(apiError(code), httpStatus.payloadTooLarge)
    });

const bookmarkId = type("string.uuid");

const bookmarkIdParam = validator("param", (value): { id: string } => {
    const id = value["id"]?.trim() ?? "";

    return {
        id: bookmarkId(id) instanceof type.errors ? "" : id
    };
});

export {
    apiError,
    bookmarkIdParam,
    type ErrorCode,
    httpStatus,
    isErrorCode,
    millisecondsPerSecond,
    noStore,
    orThrow,
    requestBodyLimit,
    secondsPerMinute,
    secondsPerYear
};
