import { HeadContent, Scripts, useRouter } from "@tanstack/react-router";
import { appToastManager, toastTimeoutMs } from "../lib/client";
import { shareLaunchMetaName, trustedShareLaunchContent } from "../lib/share";
import { CSPProvider } from "@base-ui/react/csp-provider";
import type { Locale } from "../lib/i18n";
import { LocaleProvider } from "./LocaleProvider";
import type { ReactNode } from "react";
import { Toaster } from "./ui/toast";
import { useDocumentLocale } from "../hooks/useLocale";

const DocumentLocaleSync = (): null => {
    useDocumentLocale();

    return null;
};

const RootDocument = ({
    children,
    locale,
    timeZone,
    trustedShareLaunch
}: {
    children: ReactNode;
    locale: Locale | undefined;
    timeZone: string | undefined;
    trustedShareLaunch: boolean;
}): ReactNode => {
    const router = useRouter();
    const nonce =
        router.options.ssr?.nonce ??
        (typeof document === "undefined"
            ? ""
            : (document.querySelector('meta[property="csp-nonce"]')?.getAttribute("content") ?? ""));

    const activeLocale = locale ?? "en";
    const activeTimeZone = timeZone ?? "UTC";

    return (
        <html lang={activeLocale}>
            <head>
                <HeadContent />
                {trustedShareLaunch ? <meta content={trustedShareLaunchContent} name={shareLaunchMetaName} /> : null}
            </head>
            <body>
                <CSPProvider nonce={nonce}>
                    <LocaleProvider initialLocale={activeLocale} initialTimeZone={activeTimeZone}>
                        <DocumentLocaleSync />
                        {children}
                        <Toaster timeout={toastTimeoutMs} toastManager={appToastManager} />
                    </LocaleProvider>
                </CSPProvider>
                <Scripts />
            </body>
        </html>
    );
};

export { RootDocument };
