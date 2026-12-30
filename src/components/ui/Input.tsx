import { Input as InputPrimitive } from "@base-ui/react/input";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

const Input = ({ className, ...props }: React.ComponentProps<"input">): ReactNode => (
    <InputPrimitive
        className={cn(
            "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:focus-outline aria-invalid:border-destructive dark:bg-input/30 dark:focus-visible:outline-ring",
            className
        )}
        data-slot="input"
        {...props}
    />
);

export { Input };
