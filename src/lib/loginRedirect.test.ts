import { describe, expect, it } from "vitest";
import { loginRedirectTarget } from "./loginRedirect";

describe("loginRedirectTarget", () => {
    it.each([
        ["/", "/"],
        ["/?q=cats", "/?q=cats"],
        ["/archive", "/archive"],
        ["/settings", "/settings"],
        ["/share", "/share"],
        ["/tags/news?q=cat", "/tags/news?q=cat"]
    ])("accepts an in-app URL %s", (value, expected) => {
        expect(loginRedirectTarget(value)).toBe(expected);
    });

    it("forces confirmation when a share target carries content across sign-in", () => {
        expect(loginRedirectTarget("/share?url=https%3A%2F%2Fexample.com%2Fa")).toBe(
            "/share?url=https%3A%2F%2Fexample.com%2Fa&confirm=1"
        );

        expect(loginRedirectTarget("/share?confirm=1&url=https%3A%2F%2Fexample.com")).toBe(
            "/share?confirm=1&url=https%3A%2F%2Fexample.com"
        );
    });

    it.each(["https://evil.example/", "//evil.example/", "/\\evil.example/", "/login", "/unknown", "/%73hare?url=x"])(
        "rejects an out-of-app URL %s",
        (value) => {
            expect(loginRedirectTarget(value)).toBeNull();
        }
    );

    it("rejects a null target", () => {
        expect(loginRedirectTarget(null)).toBeNull();
    });
});
