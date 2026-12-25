import type { ErrorCode } from "./errorMessage";
import type { MiddlewareHandler } from "hono";
import { apiError } from "./apiError";
import { bodyLimit } from "hono/body-limit";
import { httpStatus } from "./httpStatus";

const defaultRequestBytes = 16_384;

const requestBodyLimit = (code: ErrorCode, maxBytes: number = defaultRequestBytes): MiddlewareHandler =>
    bodyLimit({
        maxSize: maxBytes,
        onError: (context) => context.json(apiError(code), httpStatus.payloadTooLarge)
    });

export { requestBodyLimit };
