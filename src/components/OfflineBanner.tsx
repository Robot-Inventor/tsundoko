import { WifiIcon, WifiOffIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { useConnectionNotice } from "../hooks/useConnectionNotice";
import { useTranslation } from "react-i18next";

const OfflineBanner = (): ReactNode => {
    const notice = useConnectionNotice();
    const { t: translate } = useTranslation();

    if (notice === null) {
        return null;
    }

    const offline = notice.kind === "offline";

    return (
        <div
            aria-live="polite"
            className={cn(
                "pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-center justify-center gap-2 px-4 pt-3 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))] text-sm font-medium motion-reduce:animate-none",
                offline ? "bg-destructive text-destructive-foreground" : "bg-success text-success-foreground",
                notice.closing
                    ? "animate-out fade-out slide-out-to-bottom-2 fill-mode-forwards duration-200"
                    : "animate-in fade-in slide-in-from-bottom-2 duration-200"
            )}
            role="status"
        >
            {offline ? (
                <WifiOffIcon aria-hidden="true" className="size-4 shrink-0" />
            ) : (
                <WifiIcon aria-hidden="true" className="size-4 shrink-0" />
            )}
            <span>{translate(offline ? "network.offline" : "network.restored")}</span>
        </div>
    );
};

export { OfflineBanner };
