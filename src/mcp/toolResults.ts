import type { CallToolResult } from "@modelcontextprotocol/server";
import type { RateLimitResult } from "../lib/rateLimit";

const textContent = (text: string): CallToolResult => ({
    content: [
        {
            text,
            type: "text"
        }
    ]
});

const textResult = (value: unknown): CallToolResult => textContent(JSON.stringify(value));

const errorResult = (message: string): CallToolResult => ({
    ...textContent(message),
    isError: true
});

const rateLimitFailure = async (
    limiter: (key: string) => Promise<RateLimitResult>,
    userId: string
): Promise<CallToolResult | null> => {
    const result = await limiter(userId);

    return result.allowed
        ? null
        : errorResult(`Rate limit exceeded. Retry after ${String(result.retryAfterSeconds)} seconds.`);
};

const withRateLimit =
    <TInput extends unknown[]>(
        limiter: (key: string) => Promise<RateLimitResult>,
        handler: (userId: string, ...input: TInput) => Promise<CallToolResult>
    ): ((userId: string, ...input: TInput) => Promise<CallToolResult>) =>
    async (userId, ...input) =>
        (await rateLimitFailure(limiter, userId)) ?? handler(userId, ...input);

export { errorResult, rateLimitFailure, textResult, withRateLimit };
