import { type QueryKey, useQuery } from "@tanstack/react-query";
import type { ErrorCode } from "../lib/errorCodes";
import { errorMessage } from "../lib/errorMessage";
import { type } from "arktype";

interface ValidatedApiQueryOptions<TData> {
    errorCode: ErrorCode;
    queryKey: QueryKey;
    request: () => Promise<Response>;
    schema: (value: unknown) => TData | type.errors;
}

const useValidatedApiQuery = <TData>({
    errorCode,
    queryKey,
    request,
    schema
}: ValidatedApiQueryOptions<TData>): { data: TData | null; error: string | null } => {
    const { data, isError } = useQuery({
        queryFn: async (): Promise<TData> => {
            const response = await request();
            const invalid = new Error(errorMessage(errorCode));

            if (!response.ok) {
                throw invalid;
            }

            const parsed = schema(await response.json());

            if (parsed instanceof type.errors) {
                throw invalid;
            }

            return parsed;
        },
        queryKey
    });

    return {
        data: data ?? null,
        error: isError ? errorMessage(errorCode) : null
    };
};

export { useValidatedApiQuery };
