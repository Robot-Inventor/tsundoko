import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger
} from "./ui/dropdown-menu";
import { Button } from "./ui/button";
import type { ReactNode } from "react";

interface RadioMenuProps {
    groupLabel: string;
    icon: ReactNode;
    onChange?: ((value: string) => void) | undefined;
    options: Array<{ label: string; value: string }>;
    triggerLabel: string;
    value: string;
}

const RadioMenu = ({ groupLabel, icon, onChange, options, triggerLabel, value }: RadioMenuProps): ReactNode => (
    <DropdownMenu>
        <DropdownMenuTrigger render=<Button className="max-md:my-3" size="sm" variant="ghost" />>
            {icon}
            <span>{triggerLabel}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-48 whitespace-nowrap">
            <DropdownMenuRadioGroup
                onValueChange={(next) => {
                    if (typeof next === "string" && next !== value) {
                        onChange?.(next);
                    }
                }}
                value={value}
            >
                {/* GroupLabel needs a RadioGroup parent; outside one Base UI throws. */}
                <DropdownMenuLabel>{groupLabel}</DropdownMenuLabel>
                {options.map((option) => (
                    <DropdownMenuRadioItem closeOnClick key={option.value} value={option.value}>
                        {option.label}
                    </DropdownMenuRadioItem>
                ))}
            </DropdownMenuRadioGroup>
        </DropdownMenuContent>
    </DropdownMenu>
);

export { RadioMenu };
