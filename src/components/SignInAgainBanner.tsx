import { Button } from "./ui/button";
import type { ReactNode } from "react";
import { useSignInAgain } from "../hooks/useAccount";

const SignInAgainBanner = ({ actionLabel, message }: { actionLabel: string; message: string }): ReactNode => {
    const signInAgain = useSignInAgain();

    return (
        <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3"
            role="status"
        >
            <p className="text-sm">{message}</p>
            <Button
                onClick={() => {
                    void signInAgain();
                }}
                size="sm"
                variant="outline"
            >
                {actionLabel}
            </Button>
        </div>
    );
};

export { SignInAgainBanner };
