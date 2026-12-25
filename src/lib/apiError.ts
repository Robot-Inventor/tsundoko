import type { ErrorCode } from "./errorMessage";
import { HTTPException } from "hono/http-exception";
import { httpStatus } from "./httpStatus";

const apiError = (code: ErrorCode): { error: { code: ErrorCode } } => ({
    error: {
        code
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
