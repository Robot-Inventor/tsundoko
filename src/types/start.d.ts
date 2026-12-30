import type { getRouter } from "../router";

declare module "@tanstack/router-core" {
    interface Register {
        router: ReturnType<typeof getRouter>;
        server: {
            requestContext: {
                nonce?: string;
                trustedShareLaunch?: boolean;
            };
        };
    }
}

declare module "@tanstack/react-start" {
    interface Register {
        server: {
            requestContext: {
                nonce?: string;
                trustedShareLaunch?: boolean;
            };
        };
    }
}

declare module "@tanstack/react-router" {
    interface Register {
        server: {
            requestContext: {
                nonce?: string;
                trustedShareLaunch?: boolean;
            };
        };
    }
}

export {};
