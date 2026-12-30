import { Link, useLoaderData, useLocation, useRouter, useSearch } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { Input } from "./ui/Input";
import { hasPendingShare } from "../lib/share";
import { useSignUp } from "../hooks/useSessions";
import { useTranslation } from "react-i18next";

const SignUpPage = (): ReactNode => {
    const { needsSetup } = useLoaderData({ from: "/_auth/signup" });
    const { redirect } = useSearch({ from: "/_auth/signup" });
    const { pendingShareId } = useLocation().state;
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const signUpMutation = useSignUp();
    const { t: translate } = useTranslation();

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <h1 className="text-xl font-semibold">
                    {needsSetup ? translate("auth.setupTitle") : translate("auth.signUpTitle")}
                </h1>
                <p className="text-muted-foreground">{translate("auth.signUpDescription")}</p>
            </div>
            <form
                className="space-y-6"
                onSubmit={(event) => {
                    event.preventDefault();
                    void (async (): Promise<void> => {
                        setError(null);

                        try {
                            await signUpMutation.mutateAsync({ email, name });
                            await router.navigate({
                                href: redirect ?? (hasPendingShare(pendingShareId) ? "/share" : "/"),
                                state: {
                                    pendingShareId
                                },
                                to: "/"
                            });
                        } catch (cause) {
                            setError(cause instanceof Error ? cause.message : translate("auth.signUpFailed"));
                        }
                    })();
                }}
            >
                <div className="space-y-2">
                    <label className="block text-sm font-medium" htmlFor="email">
                        {translate("auth.emailLabel")}
                    </label>
                    <Input
                        autoComplete="email"
                        id="email"
                        onChange={(event) => {
                            setEmail(event.target.value);
                        }}
                        required
                        type="email"
                        value={email}
                    />
                </div>
                <div className="space-y-2">
                    <label className="block text-sm font-medium" htmlFor="name">
                        {translate("auth.usernameLabel")}
                    </label>
                    <Input
                        autoComplete="nickname"
                        id="name"
                        onChange={(event) => {
                            setName(event.target.value);
                        }}
                        required
                        value={name}
                    />
                </div>
                <Button className="w-full" disabled={signUpMutation.isPending} type="submit">
                    {needsSetup ? translate("auth.createAccount") : translate("auth.registerPasskey")}
                </Button>
            </form>
            {!needsSetup && (
                <p className="text-center text-sm text-muted-foreground">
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
                        to="/signin"
                    >
                        {translate("auth.backToSignIn")}
                    </Link>
                </p>
            )}
            <FormError>{error}</FormError>
        </div>
    );
};

export { SignUpPage };
