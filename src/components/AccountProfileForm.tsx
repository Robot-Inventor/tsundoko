import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { type ReactNode, useRef, useState } from "react";
import { useUpdateAccountName, useUpdateAvatar } from "../hooks/useAccountMutations";
import type { Account } from "../lib/meClient";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { errorMessage } from "../lib/errorMessage";
import { notifySuccess } from "../lib/appToast";
import { useTranslation } from "react-i18next";

const avatarAccept = "image/png,image/jpeg,image/webp";

interface AccountAvatarFormProps {
    account: Account;
}

const AccountAvatarForm = ({ account }: AccountAvatarFormProps): ReactNode => {
    const updateAvatar = useUpdateAvatar();
    const fileInput = useRef<HTMLInputElement>(null);
    const [avatarError, setAvatarError] = useState<string | null>(null);
    const { t: translate } = useTranslation();

    const sendAvatar = async (request: RequestInit): Promise<void> => {
        setAvatarError(null);

        try {
            await updateAvatar.mutateAsync(request);
            notifySuccess(translate("settings.avatarChanged"));
        } catch (cause) {
            setAvatarError(cause instanceof Error ? cause.message : errorMessage("avatar.changeFailed"));
        }
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center gap-4">
                <Avatar size="lg">
                    <AvatarImage alt="" referrerPolicy="no-referrer" src={account.avatarUrl} />
                    <AvatarFallback aria-hidden="true">{Array.from(account.name)[0] ?? ""}</AvatarFallback>
                </Avatar>
                <div className="flex flex-wrap gap-2">
                    <Button
                        disabled={updateAvatar.isPending}
                        onClick={() => {
                            fileInput.current?.click();
                        }}
                        size="sm"
                        variant="outline"
                    >
                        {translate("settings.changeAvatar")}
                    </Button>
                    {account.avatarUrl.startsWith("data:") ? (
                        <Button
                            disabled={updateAvatar.isPending}
                            onClick={() => {
                                void sendAvatar({ method: "DELETE" });
                            }}
                            size="sm"
                            variant="ghost"
                        >
                            {translate("settings.useGravatar")}
                        </Button>
                    ) : null}
                </div>
                <input
                    accept={avatarAccept}
                    aria-label={translate("settings.avatarInputLabel")}
                    className="sr-only"
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";

                        if (file) {
                            void sendAvatar({
                                body: file,
                                headers: {
                                    "content-type": file.type
                                },
                                method: "POST"
                            });
                        }
                    }}
                    ref={fileInput}
                    tabIndex={-1}
                    type="file"
                />
            </div>
            {avatarError ? (
                <p className="text-sm text-destructive" role="alert">
                    {avatarError}
                </p>
            ) : null}
        </div>
    );
};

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

export { AccountAvatarForm, AccountNameForm };
