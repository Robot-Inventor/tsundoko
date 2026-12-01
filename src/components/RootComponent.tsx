import { AppLayout } from "./AppLayout";
import { AuthLayout } from "./AuthLayout";
import type { ReactNode } from "react";
import { useDocumentLocale } from "../hooks/useDocumentLocale";
import { usePresentedLocation } from "../hooks/usePresentedLocation";

const RootComponent = (): ReactNode => {
    const { pathname } = usePresentedLocation();

    useDocumentLocale();

    return pathname === "/login" || pathname === "/signup" ? <AuthLayout /> : <AppLayout />;
};

export { RootComponent };
