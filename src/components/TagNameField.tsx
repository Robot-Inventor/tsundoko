import type { ReactNode, RefObject } from "react";
import { Input } from "./ui/Input";
import { useTranslation } from "react-i18next";

interface TagNameFieldProps {
    describedBy: string;
    disabled: boolean;
    invalid: boolean;
    name: string;
    nameInput: RefObject<HTMLInputElement | null>;
    onChange: (name: string) => void;
}

const TagNameField = ({ describedBy, disabled, invalid, name, nameInput, onChange }: TagNameFieldProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <div className="space-y-1">
            <label className="block text-sm font-medium" htmlFor="tag-label">
                {translate("tag.nameLabel")}
            </label>
            <Input
                aria-describedby={describedBy}
                aria-invalid={invalid}
                autoComplete="off"
                data-1p-ignore="true"
                id="tag-label"
                name="tag-label"
                onChange={(event) => {
                    onChange(event.currentTarget.value);
                }}
                readOnly={disabled}
                ref={nameInput}
                required
                value={name}
            />
        </div>
    );
};

export { TagNameField };
