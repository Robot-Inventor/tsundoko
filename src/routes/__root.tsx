import { type Locale, getI18n } from "../lib/i18n";
import { Outlet, createRootRouteWithContext, useRouteContext } from "@tanstack/react-router";
import { RootErrorComponent, RootNotFound } from "../components/RootFallback";
import { accountQuery, sessionQuery } from "../lib/queries";
import { readFallbackLocale, readFallbackTimeZone, readTrustedShareLaunch } from "../lib/requestLocale";
import type { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { RootDocument } from "../components/RootDocument";
import appCss from "../index.css?url";
import { getDocumentTitle } from "../lib/search";

interface RootContext {
    locale: Locale;
    timeZone: string;
    trustedShareLaunch: boolean;
}

const RootComponent = (): ReactNode => {
    const { locale, timeZone, trustedShareLaunch } = useRouteContext({ from: "__root__" });

    return (
        <RootDocument locale={locale} timeZone={timeZone} trustedShareLaunch={trustedShareLaunch}>
            <Outlet />
        </RootDocument>
    );
};

const Route = createRootRouteWithContext<{
    queryClient: QueryClient;
}>()({
    beforeLoad: async ({ context }): Promise<RootContext> => {
        const signedIn = await context.queryClient.query({ ...sessionQuery, staleTime: "static" }).catch(() => null);
        const account = signedIn
            ? await context.queryClient.query({ ...accountQuery, staleTime: "static" }).catch(() => null)
            : null;

        const locale = account?.locale ?? (await readFallbackLocale());

        return {
            locale,
            timeZone: await readFallbackTimeZone(),
            trustedShareLaunch: await readTrustedShareLaunch()
        };
    },
    component: RootComponent,
    errorComponent: RootErrorComponent,
    head: ({ matches }) => {
        const locale = matches[0]?.context.locale ?? "en";
        const lastMatchIndex = -1;
        const pathname = matches.at(lastMatchIndex)?.pathname ?? "/";
        const translate = getI18n(locale).t;
        const lastMatch = matches.at(lastMatchIndex);
        // oxlint-disable-next-line no-underscore-dangle -- TanStack Router marks unmatched routes with `_notFound`.
        const isNotFound = lastMatch?.status === "notFound" || lastMatch?._notFound === true;
        const title = getDocumentTitle(pathname, isNotFound, translate);

        return {
            links: [
                {
                    href: appCss,
                    rel: "stylesheet"
                },
                {
                    crossOrigin: "use-credentials",
                    href: "/manifest.webmanifest",
                    rel: "manifest"
                },
                {
                    href: "/favicon.svg",
                    rel: "icon",
                    type: "image/svg+xml"
                },
                {
                    href: "/icons/apple-touch-icon.png",
                    rel: "apple-touch-icon"
                }
            ],
            meta: [
                {
                    charSet: "utf-8"
                },
                {
                    content: "light dark",
                    name: "color-scheme"
                },
                {
                    content: "width=device-width, initial-scale=1.0, viewport-fit=cover",
                    name: "viewport"
                },
                {
                    content: "#ffffff",
                    media: "(prefers-color-scheme: light)",
                    name: "theme-color"
                },
                {
                    content: "#0a0a0a",
                    media: "(prefers-color-scheme: dark)",
                    name: "theme-color"
                },
                {
                    content: "yes",
                    name: "mobile-web-app-capable"
                },
                {
                    content: "yes",
                    name: "apple-mobile-web-app-capable"
                },
                {
                    content: "Tsundoko",
                    name: "apple-mobile-web-app-title"
                },
                {
                    title
                }
            ]
        };
    },
    notFoundComponent: RootNotFound
});

export { type RootContext, Route };
