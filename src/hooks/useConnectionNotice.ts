import { useEffect, useRef, useState } from "react";
import { subscribeOnlineStatus } from "../lib/onlineStatus";

const recoveryDisplayMs = 3000;
const fadeOutMs = 200;

interface ConnectionNotice {
    closing: boolean;
    kind: "offline" | "online";
}

const initialNotice = (): ConnectionNotice | null => {
    if (navigator.onLine) {
        return null;
    }

    return {
        closing: false,
        kind: "offline"
    };
};

const useConnectionNotice = (): ConnectionNotice | null => {
    const [notice, setNotice] = useState<ConnectionNotice | null>(initialNotice);
    const wasOffline = useRef(notice?.kind === "offline");
    const timers = useRef<number[]>([]);

    useEffect(() => {
        const clearTimers = (): void => {
            for (const timer of timers.current) {
                clearTimeout(timer);
            }

            timers.current = [];
        };

        const unsubscribe = subscribeOnlineStatus((online) => {
            if (!online) {
                clearTimers();
                wasOffline.current = true;
                setNotice({ closing: false, kind: "offline" });

                return;
            }

            if (!wasOffline.current) {
                return;
            }

            clearTimers();
            wasOffline.current = false;
            setNotice({ closing: false, kind: "online" });

            timers.current = [
                window.setTimeout(() => {
                    setNotice({ closing: true, kind: "online" });
                }, recoveryDisplayMs),
                window.setTimeout(() => {
                    setNotice(null);
                }, recoveryDisplayMs + fadeOutMs)
            ];
        });

        return (): void => {
            unsubscribe();
            clearTimers();
        };
    }, []);

    return notice;
};

export { useConnectionNotice };
