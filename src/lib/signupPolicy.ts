import { db } from "../db";
import { env } from "../env";
import { eq } from "drizzle-orm";
import { user } from "../db/auth-schema";

const noAccounts = 0;
const needsSetupCacheMs = 5_000;

let needsSetupCache: { expiresAt: number; value: boolean } | null = null;

const refreshSetupCache = async (now: number): Promise<boolean> => {
    const value = (await db.$count(user)) === noAccounts;
    needsSetupCache = {
        expiresAt: now + needsSetupCacheMs,
        value
    };

    return value;
};

const needsSetup = async (): Promise<boolean> => {
    const now = Date.now();

    return needsSetupCache && needsSetupCache.expiresAt > now ? needsSetupCache.value : refreshSetupCache(now);
};

const signupAllowed = async (): Promise<boolean> => (await db.$count(user)) === noAccounts || env.ENABLE_SIGNUP;

const emailTaken = async (email: string): Promise<boolean> =>
    (await db.$count(user, eq(user.email, email))) > noAccounts;

export { emailTaken, needsSetup, signupAllowed };
