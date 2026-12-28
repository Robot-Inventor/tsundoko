import type { ComponentProps, ReactNode } from "react";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";

const DestructiveButton = ({ className, ...props }: Omit<ComponentProps<typeof Button>, "variant">): ReactNode => (
    <Button
        {...props}
        className={cn(
            "text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20",
            className
        )}
        variant="ghost"
    />
);

export { DestructiveButton };
