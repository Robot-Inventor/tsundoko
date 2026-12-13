import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    clearPendingShare,
    getShareVersion,
    hasPendingShare,
    invalidatePendingShares,
    savePendingShare,
    takePendingShare
} from "./pendingShare";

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

beforeEach(() => {
    store.clear();
    vi.stubGlobal("sessionStorage", storage);
    vi.stubGlobal("localStorage", storage);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("pending share", () => {
    it("requires confirmation once after sign-in", () => {
        const url = "https://example.com/article";
        const id = savePendingShare({ url })?.pendingShareId;

        expect(takePendingShare(id)).toEqual({ requiresConfirmation: true, urls: [url] });
        expect(takePendingShare(id)).toBeNull();
    });

    it("expires after five minutes even during sign-up", () => {
        vi.useFakeTimers();
        const id = savePendingShare({ url: "https://example.com" })?.pendingShareId;
        expect(hasPendingShare(id)).toBe(true);

        const fiveMinutesMs = 300_000;
        vi.advanceTimersByTime(fiveMinutesMs);
        expect(hasPendingShare(id)).toBe(false);
        expect(takePendingShare(id)).toBeNull();
    });

    it("invalidates a pending share when another tab signs out", () => {
        const id = savePendingShare({ url: "https://example.com" })?.pendingShareId;

        vi.stubGlobal("sessionStorage", { removeItem: vi.fn() });
        invalidatePendingShares();
        vi.stubGlobal("sessionStorage", storage);

        expect(takePendingShare(id)).toBeNull();
    });

    it("does not revive an in-flight share after sign-out", () => {
        const startedBeforeLogout = getShareVersion();
        invalidatePendingShares();

        const state = savePendingShare({ url: "https://example.com" }, startedBeforeLogout);
        expect(state).toBeNull();
    });

    it("does not let a late response replace a newer share", () => {
        const previous = getShareVersion();
        clearPendingShare();
        const pendingShareId = savePendingShare({ url: "https://example.com/new" })?.pendingShareId;

        expect(savePendingShare({ url: "https://example.com/old" }, previous)).toBeNull();
        expect(hasPendingShare(pendingShareId)).toBe(true);
    });

    it("rejects unrelated sign-ins and discarded shares", () => {
        const previous = savePendingShare({ url: "https://example.com/old" })?.pendingShareId;
        const current = savePendingShare({ url: "https://example.com/new" })?.pendingShareId;

        expect(takePendingShare(previous)).toBeNull();
        expect(hasPendingShare()).toBe(false);
        expect(hasPendingShare(current)).toBe(true);

        clearPendingShare();
        expect(takePendingShare(current)).toBeNull();
    });
});
