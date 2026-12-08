import { type ReactNode, useState } from "react";
import type { Account } from "../lib/meClient";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { notifySuccess } from "../lib/appToast";
import { useTranslation } from "react-i18next";
import { useUpdateAccountName } from "../hooks/useAccountMutations";

interface AccountNameFormProps {
    account: Account;
}

const AccountNameForm = ({ account }: AccountNameFormProps): ReactNode => {
    const updateName = useUpdateAccountName();
    const [nameEdit, setNameEdit] = useState<string | null>(null);
    const [nameError, setNameError] = useState<string | null>(null);
    const { t: translate } = useTranslation();
    const name = nameEdit ?? account.name;

    const saveName = async (nextName: string): Promise<void> => {
        setNameError(null);

        try {
            await updateName.mutateAsync(nextName);
            notifySuccess(translate("settings.saveSuccess"));
        } catch {
            setNameError(translate("errors.auth.updateFailed"));
        }
    };

    return (
        <form
            className="space-y-2"
            onSubmit={(event) => {
                event.preventDefault();
                void saveName(name.trim());
            }}
        >
            <label className="block text-sm font-medium" htmlFor="account-name">
                {translate("auth.usernameLabel")}
            </label>
            <div className="flex gap-2">
                <Input
                    autoComplete="nickname"
                    id="account-name"
                    onChange={(event) => {
                        setNameEdit(event.target.value);
                    }}
                    required
                    value={name}
                />
                <Button disabled={updateName.isPending || name.trim() === ""} type="submit">
                    {translate("common.save")}
                </Button>
            </div>
            {nameError ? (
                <p className="text-sm text-destructive" role="alert">
                    {nameError}
                </p>
            ) : null}
        </form>
    );
};

export { AccountNameForm };
