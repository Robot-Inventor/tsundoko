import { RateLimiterRes, createGate } from "./serverNetwork";
import { expect, it } from "vitest";

const twoSlots = 2;
const oneSlot = 1;

const deferred = <T>(): [Promise<T>, (value: T) => void] => {
    let resolve: (value: T) => void = (): null => null;
    const promise = new Promise<T>((done) => {
        resolve = done;
    });

    return [promise, resolve];
};

type Gate = <T>(key: string, task: () => Promise<T>) => Promise<T>;

const withHeldSlot = async (
    maxConcurrent: number,
    maxPerKey: number,
    verify: (gate: Gate) => Promise<void>
): Promise<void> => {
    const gate = createGate(maxConcurrent, maxPerKey);
    const [started, markStarted] = deferred<null>();
    const [release, markReleased] = deferred<null>();
    const running = gate("user-a", async (): Promise<null> => {
        markStarted(null);
        await release;

        return null;
    });

    await started;
    await verify(gate);
    markReleased(null);
    await running;
};

it("createGate rejects a task from the same key while its slot is held", async () => {
    await withHeldSlot(twoSlots, oneSlot, (gate) =>
        expect(gate("user-a", (): Promise<null> => Promise.resolve(null))).rejects.toBeInstanceOf(RateLimiterRes)
    );
});

it("createGate admits another key while the global pool has room", async () => {
    await withHeldSlot(twoSlots, oneSlot, (gate) =>
        expect(gate("user-b", (): Promise<string> => Promise.resolve("ok"))).resolves.toBe("ok")
    );
});

it("createGate rejects a task once the global pool is full", async () => {
    await withHeldSlot(oneSlot, twoSlots, (gate) =>
        expect(gate("user-b", (): Promise<null> => Promise.resolve(null))).rejects.toBeInstanceOf(RateLimiterRes)
    );
});
