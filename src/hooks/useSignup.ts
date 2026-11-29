import { apiErrorMessage, authErrorMessage } from "../lib/errorMessage";
import { authClient, clearAuthState } from "../lib/authClient";
import type { AsyncMutation } from "../lib/mutationTypes";
import { signupContextMarker } from "../lib/signupContext";
import { useLocale } from "./useLocale";
import { useMutation } from "@tanstack/react-query";

type SignupContextResult = { kind: "error"; message: string } | { kind: "ready" };

const requestSignupContext = async (email: string, locale: "ja" | "en", name: string): Promise<SignupContextResult> => {
    const response = await fetch("/api/auth/signup-context", {
        body: JSON.stringify({ email, locale, name }),
        headers: {
            "content-type": "application/json"
        },
        method: "POST"
    });

    return response.ok
        ? {
              kind: "ready"
          }
        : {
              kind: "error",
              message: apiErrorMessage(await response.json().catch(() => null), "signup.startFailed")
          };
};

interface SignupInput {
    email: string;
    name: string;
}

const useSignup = (): AsyncMutation<void, SignupInput> => {
    const { locale } = useLocale();

    return useMutation({
        mutationFn: async ({ email, name }: SignupInput): Promise<void> => {
            const context = await requestSignupContext(email, locale, name);

            if (context.kind === "error") {
                throw new Error(context.message);
            }

            const result = await authClient.passkey.addPasskey({
                context: signupContextMarker,
                createSession: true
            });

            if (result.error) {
                throw new Error(authErrorMessage(result.error, "auth.signupFailed"));
            }

            clearAuthState();
        }
    });
};

export { useSignup };
