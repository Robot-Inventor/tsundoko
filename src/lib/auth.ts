import { account, apikey, passkey as passkeys, session, user, verification } from "../db/auth-schema";
import { apiKey } from "@better-auth/api-key";
import { authHooks } from "./authHooks";
import { authPasskeyPlugin } from "./authPasskeyPlugin";
import { betterAuth } from "better-auth";
import { db } from "../db";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { env } from "../env";

const auth = betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            account,
            apikey,
            passkey: passkeys,
            session,
            user,
            verification
        },
        transaction: true
    }),
    emailAndPassword: {
        enabled: false
    },
    hooks: authHooks,
    plugins: [
        apiKey({
            defaultPrefix: "tsd_",
            keyExpiration: {
                maxExpiresIn: 365
            },
            rateLimit: {
                enabled: false
            },
            requireName: true
        }),
        authPasskeyPlugin
    ],
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: ["http://localhost:5173"]
});

export { auth };
