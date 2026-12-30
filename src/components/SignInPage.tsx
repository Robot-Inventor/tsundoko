import { Link, useLoaderData, useLocation, useRouter, useSearch } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { authClient } from "../lib/client";
import { authErrorMessage } from "../lib/i18n";
import { hasPendingShare } from "../lib/share";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

const SignInPage = (): ReactNode => {
    const { needsSetup, signUpEnabled } = useLoaderData({ from: "/_auth/signin" });
    const { redirect } = useSearch({ from: "/_auth/signin" });
    const { pendingShareId } = useLocation().state;
    const router = useRouter();
    const queryClient = useQueryClient();
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const { t: translate } = useTranslation();

    const signIn = async (): Promise<void> => {
        setBusy(true);
        setError(null);

        try {
            const result = await authClient.signIn.passkey();

            if (result.error) {
                setError(authErrorMessage(result.error, "auth.signInFailed"));
            } else {
                queryClient.clear();
                if (hasPendingShare(pendingShareId)) {
                    await router.navigate({
                        state: {
                            pendingShareId
                        },
                        to: "/share"
                    });
                } else {
                    await router.navigate({ href: redirect ?? "/", to: "/" });
                }
            }
        } catch {
            setError(translate("auth.signInFailed"));
        }

        setBusy(false);
    };

    const handleSignIn = (): void => {
        void signIn();
    };

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <h1 className="text-xl font-semibold">{translate("auth.signInTitle")}</h1>
                <p className="text-muted-foreground">{translate("auth.signInDescription")}</p>
            </div>
            <Button className="w-full" disabled={busy} onClick={handleSignIn}>
                {translate("auth.signInButton")}
            </Button>
            {needsSetup || signUpEnabled ? (
                <p className="text-center text-sm text-muted-foreground">
                    {translate("auth.noAccount")}{" "}
                    <Link
                        className="underline"
                        search={
                            redirect
                                ? {
                                      redirect
                                  }
                                : {}
                        }
                        state={{ pendingShareId }}
                        to="/signup"
                    >
                        {translate("auth.signUpLink")}
                    </Link>
                </p>
            ) : null}
            <FormError>{error}</FormError>
        </div>
    );
};

export { SignInPage };
