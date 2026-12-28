import * as share from "./share";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const store = new Map<string, string>();

const storage = {
    getItem: (key: string): string | null => store.get(key) ?? null,
    removeItem: (key: string): void => {
        store.delete(key);
    },
    setItem: (key: string, value: string): void => {
        store.set(key, value);
    }
} as const;

const save = (url: string, version?: string): string | undefined =>
    share.savePendingShare({ url }, version)?.pendingShareId;

beforeEach(() => {
    store.clear();
    vi.stubGlobal("sessionStorage", storage);
    vi.stubGlobal("localStorage", storage);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it("pending share requires confirmation once after sign-in", () => {
    const id = save("https://example.com/article");

    expect(share.takePendingShare(id)).toEqual({ requiresConfirmation: true, urls: ["https://example.com/article"] });
    expect(share.takePendingShare(id)).toBeNull();
});

it("pending share expires after five minutes even during sign-up", () => {
    vi.useFakeTimers();
    const fiveMinutesMs = 300_000;
    const id = save("https://example.com");
    expect(share.hasPendingShare(id)).toBe(true);

    vi.advanceTimersByTime(fiveMinutesMs);
    expect(share.hasPendingShare(id)).toBe(false);
    expect(share.takePendingShare(id)).toBeNull();
});

it("pending share is invalidated when another tab signs out", () => {
    const id = save("https://example.com");

    vi.stubGlobal("sessionStorage", { removeItem: vi.fn() });
    share.invalidatePendingShares();
    vi.stubGlobal("sessionStorage", storage);

    expect(share.takePendingShare(id)).toBeNull();
});

it("pending share does not revive an in-flight share after sign-out", () => {
    const startedBeforeSignOut = share.getShareVersion();
    share.invalidatePendingShares();

    expect(share.savePendingShare({ url: "https://example.com" }, startedBeforeSignOut)).toBeNull();
});

it("pending share does not let a late response replace a newer share", () => {
    const previous = share.getShareVersion();
    share.clearPendingShare();
    const pendingShareId = save("https://example.com/new");

    expect(share.savePendingShare({ url: "https://example.com/old" }, previous)).toBeNull();
    expect(share.hasPendingShare(pendingShareId)).toBe(true);
});

it("pending share rejects unrelated sign-ins and discarded shares", () => {
    const previous = save("https://example.com/old");
    const current = save("https://example.com/new");

    expect(share.takePendingShare(previous)).toBeNull();
    expect(share.hasPendingShare()).toBe(false);
    expect(share.hasPendingShare(current)).toBe(true);

    share.clearPendingShare();
    expect(share.takePendingShare(current)).toBeNull();
});
