import { type ApiToken, listTokens } from "../lib/tagClient";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../lib/client";

const useApiTokens = (): UseQueryResult<ApiToken[]> => useQuery({ queryFn: listTokens, queryKey: queryKeys.tokens });

export { useApiTokens };
