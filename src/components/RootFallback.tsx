import { type ErrorComponentProps, Link, useRouteContext } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { RootDocument } from "./RootDocument";
import { useTranslation } from "react-i18next";

const RootErrorContent = ({ reset }: ErrorComponentProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
            <h1 className="text-xl font-semibold">{translate("errors.pageLoadFailed")}</h1>
            <button className="underline" onClick={reset} type="button">
                {translate("common.retry")}
            </button>
        </div>
    );
};

const RootErrorComponent = (props: ErrorComponentProps): ReactNode => {
    const context = useRouteContext({ from: "__root__" });

    return (
        <RootDocument locale={context.locale} timeZone={context.timeZone} trustedShareLaunch={false}>
            <RootErrorContent {...props} />
        </RootDocument>
    );
};

const RootNotFound = (): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
            <h1 className="text-xl font-semibold">{translate("page.notFound")}</h1>
            <Link className="underline" to="/">
                {translate("common.home")}
            </Link>
        </div>
    );
};

export { RootErrorComponent, RootNotFound };
