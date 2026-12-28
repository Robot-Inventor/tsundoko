import * as authSchema from "../db/auth-schema";
import { authHooks, authPasskeyPlugin } from "./authHooks";
import { apiKey } from "@better-auth/api-key";
import { betterAuth } from "better-auth";
import { db } from "../db";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { env } from "../env";

const auth = betterAuth({
    advanced: {
        ipAddress: {
            ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"]
        }
    },
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: authSchema,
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
