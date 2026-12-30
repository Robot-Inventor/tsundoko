import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ApiToken } from "../lib/tagClient";
import { tokensQuery } from "../lib/queries";

const useApiTokens = (): UseQueryResult<ApiToken[]> => useQuery(tokensQuery);

export { useApiTokens };
