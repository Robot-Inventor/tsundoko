import { AppLayout } from "./AppLayout";
import { AuthLayout } from "./AuthLayout";
import type { ReactNode } from "react";
import { useDocumentLocale } from "../hooks/useDocumentLocale";
import { usePresentedLocation } from "../hooks/usePresentedLocation";

const RootComponent = (): ReactNode => {
    // Swap layouts only when the rendered page swaps; the plain location flips while the
    // previous page is still on screen as the pending fallback.
    const { pathname } = usePresentedLocation();

    useDocumentLocale();

    return pathname === "/login" || pathname === "/signup" ? <AuthLayout /> : <AppLayout />;
};

export { RootComponent };
