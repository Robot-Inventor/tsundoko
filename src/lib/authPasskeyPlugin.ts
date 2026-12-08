import { createSignupUser, resolveSignupUser, verifySignup } from "./signupUser";
import { getCurrentAdapter } from "@better-auth/core/context";
import { passkey } from "@better-auth/passkey";
import { signupContextMarker } from "./signupContext";

const authPasskeyPlugin = passkey({
    registration: {
        afterVerification: async (contextData) => {
            if (contextData.context !== signupContextMarker) {
                return;
            }

            const signup = verifySignup(contextData.ctx.body, contextData.ctx.request);
            const adapter = await getCurrentAdapter(contextData.ctx.context.adapter);

            return await createSignupUser(adapter, contextData.user.id, signup);
        },
        requireSession: false,
        resolveUser: ({ ctx }) => resolveSignupUser(ctx.request)
    },
    rpName: "Tsundoko"
});

export { authPasskeyPlugin };
