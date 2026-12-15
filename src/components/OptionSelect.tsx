import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import type { ReactNode } from "react";

interface OptionSelectProps<T extends string> {
    ariaLabel: string;
    className: string;
    disabled?: boolean;
    items: ReadonlyArray<{ label: string; value: T }>;
    onValueChange: (value: T) => void;
    size?: "sm" | "default";
    value: T;
}

const OptionSelect = <T extends string>({
    ariaLabel,
    className,
    disabled = false,
    items,
    onValueChange,
    size = "default",
    value
}: OptionSelectProps<T>): ReactNode => (
    <Select
        disabled={disabled}
        items={items}
        onValueChange={(next) => {
            const matched = items.find((item) => item.value === next);

            if (matched) {
                onValueChange(matched.value);
            }
        }}
        value={value}
    >
        <SelectTrigger aria-label={ariaLabel} className={className} size={size}>
            <SelectValue />
        </SelectTrigger>
        <SelectContent>
            {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                    {item.label}
                </SelectItem>
            ))}
        </SelectContent>
    </Select>
);

export { OptionSelect };
