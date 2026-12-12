import { apiError } from "./lib/apiError";
import { auth } from "./lib/auth";
import { defineMiddleware } from "hono/handler";
import { httpStatus } from "./lib/httpStatus";

interface AuthEnv {
    Variables: {
        sessionStartedAt: Date;
        sessionToken: string;
        userId: string;
    };
}

const requireAuth = defineMiddleware<AuthEnv>(async (context, next) => {
    const session = await auth.api.getSession({ headers: context.req.raw.headers });

    if (!session) {
        return context.json(apiError("auth.loginRequired"), httpStatus.unauthorized);
    }

    context.set("sessionStartedAt", new Date(session.session.createdAt));
    context.set("sessionToken", session.session.token);
    context.set("userId", session.user.id);

    return next();
});

export { type AuthEnv, requireAuth };
