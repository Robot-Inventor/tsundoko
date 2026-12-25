import { type TokenPermissions, parseTokenPermissions } from "../lib/account";
import { auth } from "../lib/auth";
import { mcpTokenLimiter } from "../lib/serverNetwork";

type McpAuthOutcome =
    | { identity: { permissions: TokenPermissions; token: string; userId: string }; status: "authenticated" }
    | { retryAfterSeconds: number; status: "rateLimited" }
    | { status: "unauthorized" };

const authenticateMcpToken = async (request: Request): Promise<McpAuthOutcome> => {
    const token = /^Bearer\s+(?<token>\S+)$/iu.exec(request.headers.get("authorization") ?? "")?.groups?.["token"];

    if (!token) return { status: "unauthorized" };

    const result = await auth.api.verifyApiKey({
        body: {
            key: token
        }
    });

    if (!result.valid || !result.key) return { status: "unauthorized" };

    const limited = await mcpTokenLimiter(result.key.id);

    if (!limited.allowed) return { retryAfterSeconds: limited.retryAfterSeconds, status: "rateLimited" };

    return {
        identity: {
            permissions: parseTokenPermissions(result.key.permissions),
            token,
            userId: result.key.referenceId
        },
        status: "authenticated"
    };
};

export { type McpAuthOutcome, authenticateMcpToken };
