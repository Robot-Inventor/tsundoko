import { Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useDocumentLocale } from "../hooks/useDocumentLocale";

const RootComponent = (): ReactNode => {
    useDocumentLocale();

    return <Outlet />;
};

export { RootComponent };
