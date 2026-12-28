import { expect, it } from "vitest";
import { signInRedirectTarget } from "./share";

it.each([
    ["/", "/"],
    ["/?q=cats", "/?q=cats"],
    ["/archive", "/archive"],
    ["/settings", "/settings"],
    ["/share", "/share"],
    ["/tags/news?q=cat", "/tags/news?q=cat"],
    ["/share?url=https%3A%2F%2Fexample.com%2Fa", "/share?url=https%3A%2F%2Fexample.com%2Fa&confirm=1"],
    ["/share?confirm=1&url=https%3A%2F%2Fexample.com", "/share?confirm=1&url=https%3A%2F%2Fexample.com"],
    ["https://evil.example/", null],
    ["//evil.example/", null],
    ["/\\evil.example/", null],
    ["/signin", null],
    ["/unknown", null],
    ["/%73hare?url=x", null],
    [null, null]
])("signInRedirectTarget maps %s", (input, expected) => {
    expect(signInRedirectTarget(input)).toBe(expected);
});
