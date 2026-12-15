import type { ErrorCode } from "./errorCodes";
import { HTTPException } from "hono/http-exception";
import { httpStatus } from "./httpStatus";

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

export { apiError, orThrow };
