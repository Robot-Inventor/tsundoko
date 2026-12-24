import { apiError, httpStatus, requestBodyLimit } from "./lib/http";
import { createSignupToken, localeSchema, setSignupCookie } from "./lib/signupToken";
import { needsSetup, signupAllowed } from "./lib/signupPolicy";
import { Hono } from "hono";
import { auth } from "./lib/auth";
import { createRateLimit } from "./lib/serverNetwork";
import { defineMiddleware } from "hono/handler";
import { env } from "./env";
import { type } from "arktype";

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

const authRequestLimit = 30;
const forwardedForHeader = "x-forwarded-for";
const unknownClientIp = "unknown";

const signupRequest = type({
    email: type("string.trim").to("string.email"),
    locale: localeSchema,
    name: type("string.trim").to("string >= 1")
});

const authRateLimit = createRateLimit({
    key: (context) => context.req.header(forwardedForHeader)?.split(",").pop()?.trim() ?? unknownClientIp,
    limit: authRequestLimit
});

const authApi = new Hono()
    .get("/api/auth/status", authRateLimit, async (context) => {
        context.header("Cache-Control", "no-store");

        return context.json(
            {
                needsSetup: await needsSetup(),
                signupEnabled: env.ENABLE_SIGNUP
            },
            httpStatus.ok
        );
    })
    .post("/api/auth/signup-context", authRateLimit, requestBodyLimit("auth.tooLong"), async (context) => {
        context.header("Cache-Control", "no-store");

        const parsed = signupRequest(await context.req.json().catch(() => null));

        if (parsed instanceof type.errors) {
            return context.json(apiError("auth.invalidSignupInput"), httpStatus.badRequest);
        }

        if (!(await signupAllowed())) {
            return context.json(apiError("auth.signupClosed"), httpStatus.forbidden);
        }

        const email = parsed.email.toLowerCase();
        const { name } = parsed;

        setSignupCookie(
            context,
            createSignupToken({ email, locale: parsed.locale, name }),
            new URL(env.BETTER_AUTH_URL).protocol === "https:"
        );

        return context.body(null, httpStatus.noContent);
    })
    .on(["POST", "GET"], "/api/auth/*", requestBodyLimit("auth.tooLong"), (context) => auth.handler(context.req.raw));

export { authApi, type AuthEnv, requireAuth };
