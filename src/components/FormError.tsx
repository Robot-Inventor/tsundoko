import type { ReactNode } from "react";
import { cn } from "../lib/utils";

const FormError = ({ children, className, id }: { children?: ReactNode; className?: string; id?: string }): ReactNode =>
    children ? (
        <p className={cn("text-sm text-destructive", className)} id={id} role="alert">
            {children}
        </p>
    ) : null;

export { FormError };
