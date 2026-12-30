import { useEffect, useRef, useState } from "react";
import { subscribeOnlineStatus } from "../lib/client";

const recoveryMs = 3000;
const fadeMs = 200;

interface ConnectionNotice {
    closing: boolean;
    kind: "offline" | "online";
}

const offlineNotice: ConnectionNotice = {
    closing: false,
    kind: "offline"
};

const useConnectionNotice = (): ConnectionNotice | null => {
    const [notice, setNotice] = useState<ConnectionNotice | null>(() => {
        if (typeof window === "undefined" || navigator.onLine) return null;

        return offlineNotice;
    });

    const wasOffline = useRef(notice?.kind === "offline");
    const timers = useRef<number[]>([]);

    useEffect(() => {
        const clearTimers = (): void => {
            timers.current.forEach(clearTimeout);

            timers.current = [];
        };

        const unsubscribe = subscribeOnlineStatus((online) => {
            if (!online) {
                clearTimers();
                wasOffline.current = true;
                setNotice({ closing: false, kind: "offline" });
            } else if (wasOffline.current) {
                clearTimers();
                wasOffline.current = false;
                setNotice({ closing: false, kind: "online" });

                timers.current = [
                    window.setTimeout(setNotice, recoveryMs, { closing: true, kind: "online" }),
                    window.setTimeout(setNotice, recoveryMs + fadeMs, null)
                ];
            }
        });

        return (): void => {
            unsubscribe();
            clearTimers();
        };
    }, []);

    return notice;
};

export { useConnectionNotice };
