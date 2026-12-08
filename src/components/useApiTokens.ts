import { type ApiToken, listTokens } from "../lib/tokenClient";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../lib/queryKeys";

const useApiTokens = (): UseQueryResult<ApiToken[]> => useQuery({ queryFn: listTokens, queryKey: queryKeys.tokens });

export { useApiTokens };
