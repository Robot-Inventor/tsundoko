import { Button } from "./ui/button";
import type { ReactNode } from "react";
import { useRelogin } from "../hooks/useAccount";

interface ReloginBannerProps {
    actionLabel: string;
    message: string;
}

const ReloginBanner = ({ actionLabel, message }: ReloginBannerProps): ReactNode => {
    const relogin = useRelogin();

    return (
        <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3"
            role="status"
        >
            <p className="text-sm">{message}</p>
            <Button
                onClick={() => {
                    void relogin();
                }}
                size="sm"
                variant="outline"
            >
                {actionLabel}
            </Button>
        </div>
    );
};

export { ReloginBanner };
