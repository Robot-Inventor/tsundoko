import { expect, it, vi } from "vitest";
import { httpStatus } from "./lib/http";

const authRequestLimit = 30;
const oversizedValueLength = 20_000;
const oversizedValue = "x".repeat(oversizedValueLength);

process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
process.env.BETTER_AUTH_URL = "http://localhost:3300";
process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

vi.resetModules();
const { authApi } = await import("./authApi");

const postJson = async (path: string, body: object, headers: Record<string, string> = {}): Promise<Response> =>
    authApi.request(path, {
        body: JSON.stringify(body),
        headers: new Headers({ "content-type": "application/json", ...headers }),
        method: "POST"
    });

it("rejects a body larger than the limit before parsing it", async () => {
    const response = await postJson("/api/auth/sign-up-context", { email: "a@example.com", name: oversizedValue });

    expect(response.status).toBe(httpStatus.payloadTooLarge);
});

it("shares one per-IP budget between status and sign-up-context", async () => {
    const postOversizedSignUp = (ip: string): Promise<Response> =>
        postJson(
            "/api/auth/sign-up-context",
            { email: "a@example.com", name: oversizedValue },
            { "x-forwarded-for": ip }
        );

    const ip = "203.0.113.20";
    const withinBudget = await Promise.all(Array.from({ length: authRequestLimit }, () => postOversizedSignUp(ip)));

    expect(withinBudget.every((response) => response.status === httpStatus.payloadTooLarge)).toBe(true);
    expect((await postOversizedSignUp(ip)).status).toBe(httpStatus.tooManyRequests);

    expect((await postOversizedSignUp(`198.51.100.5, ${ip}`)).status).toBe(httpStatus.tooManyRequests);

    const status = await authApi.request("/api/auth/status", { headers: [["x-forwarded-for", ip]] });

    expect(status.status).toBe(httpStatus.tooManyRequests);
    expect(status.headers.get("retry-after")).toBe("60");
    expect(status.headers.get("cache-control")).toBe("no-store");
    expect((await postOversizedSignUp("203.0.113.21")).status).toBe(httpStatus.payloadTooLarge);
});

it("buckets requests by cf-connecting-ip before x-forwarded-for", async () => {
    const postOversizedSignUp = (headers: Record<string, string>): Promise<Response> =>
        postJson("/api/auth/sign-up-context", { email: "a@example.com", name: oversizedValue }, headers);

    const cfIp = "203.0.113.30";
    const withinBudget = await Promise.all(
        Array.from({ length: authRequestLimit }, () => postOversizedSignUp({ "cf-connecting-ip": cfIp }))
    );

    expect(withinBudget.every((response) => response.status === httpStatus.payloadTooLarge)).toBe(true);
    expect((await postOversizedSignUp({ "cf-connecting-ip": cfIp })).status).toBe(httpStatus.tooManyRequests);

    expect(
        (
            await postOversizedSignUp({
                "cf-connecting-ip": cfIp,
                "x-forwarded-for": "198.51.100.6"
            })
        ).status
    ).toBe(httpStatus.tooManyRequests);

    expect((await postOversizedSignUp({ "cf-connecting-ip": "203.0.113.31" })).status).toBe(httpStatus.payloadTooLarge);
});

it("rejects a body larger than the limit before forwarding it", async () => {
    const response = await postJson("/api/auth/sign-in/email", {
        email: "a@example.com",
        password: oversizedValue
    });

    expect(response.status).toBe(httpStatus.payloadTooLarge);
    expect(await response.json()).toHaveProperty("error.code", "auth.tooLong");
});
