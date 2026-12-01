import { useEffect, useState } from "react";

const noDelayMs = 0;

const usePasskeyEditingAllowed = (deadlineIso: string): boolean => {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const remaining = Date.parse(deadlineIso) - Date.now();
        const timer = setTimeout(
            () => {
                setNow(Date.now());
            },
            Math.max(remaining, noDelayMs)
        );

        return (): void => {
            clearTimeout(timer);
        };
    }, [deadlineIso]);

    return now < Date.parse(deadlineIso);
};

export { usePasskeyEditingAllowed };
