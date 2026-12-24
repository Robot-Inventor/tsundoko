import { Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useDocumentLocale } from "../hooks/useLocale";

const RootComponent = (): ReactNode => {
    useDocumentLocale();

    return <Outlet />;
};

export { RootComponent };
