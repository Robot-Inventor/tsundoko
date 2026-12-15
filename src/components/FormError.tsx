import type { ReactNode } from "react";
import { cn } from "../lib/utils";

interface FormErrorProps {
    children?: ReactNode;
    className?: string;
    id?: string;
}

const FormError = ({ children, className, id }: FormErrorProps): ReactNode =>
    children ? (
        <p className={cn("text-sm text-destructive", className)} id={id} role="alert">
            {children}
        </p>
    ) : null;

export { FormError };
