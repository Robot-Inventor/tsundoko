import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";

const maxConcurrentOutboundFetches = 8;
const maxConcurrentPerKey = 4;
const maxConcurrentImageFetches = 16;
const maxConcurrentImagePerKey = 8;
const gateWindowSeconds = 60;

const createGate = (maxConcurrent: number, maxPerKey: number) => {
    const globalPool = new RateLimiterMemory({ duration: gateWindowSeconds, points: maxConcurrent });
    const perKeyPool = new RateLimiterMemory({ duration: gateWindowSeconds, points: maxPerKey });

    return async <T>(key: string, task: () => Promise<T>): Promise<T> => {
        try {
            await globalPool.consume("process");
        } catch (error) {
            await globalPool.reward("process");

            throw error;
        }

        try {
            await perKeyPool.consume(key);
        } catch (error) {
            await globalPool.reward("process");
            await perKeyPool.reward(key);

            throw error;
        }

        try {
            return await task();
        } finally {
            await globalPool.reward("process");
            await perKeyPool.reward(key);
        }
    };
};

const runOutbound = createGate(maxConcurrentOutboundFetches, maxConcurrentPerKey);
const runImageOutbound = createGate(maxConcurrentImageFetches, maxConcurrentImagePerKey);

export { createGate, RateLimiterRes, runImageOutbound, runOutbound };
