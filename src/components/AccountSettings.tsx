// oxlint-disable import/max-dependencies -- Account settings cover avatar, name, and language.

import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { type ReactNode, useRef, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { notifyError, notifySuccess } from "../lib/appToast";
import { usePatchAccount, useUpdateAccountName, useUpdateAvatar } from "../hooks/useAccountMutations";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { ReaderModeSettings } from "./ReaderModeSettings";
import { SwipeActionSettings } from "./SwipeActionSettings";
import { errorMessage } from "../lib/errorMessage";
import { isLocale } from "../lib/locale";
import { useAccountContext } from "../hooks/useAccount";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

const avatarAccept = "image/png,image/jpeg,image/webp";

// oxlint-disable-next-line max-lines-per-function -- The three account forms share one loaded account.
const AccountSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { locale, setLocale } = useLocale();
    const updateAvatar = useUpdateAvatar();
    const updateName = useUpdateAccountName();
    const patchAccount = usePatchAccount();
    const fileInput = useRef<HTMLInputElement>(null);
    const [avatarError, setAvatarError] = useState<string | null>(null);
    const [nameEdit, setNameEdit] = useState<string | null>(null);
    const [nameError, setNameError] = useState<string | null>(null);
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

    const saveName = async (nextName: string): Promise<void> => {
        setNameError(null);

        try {
            await updateName.mutateAsync(nextName);
            notifySuccess(translate("settings.saveSuccess"));
        } catch {
            setNameError(translate("errors.auth.updateFailed"));
        }
    };

    const changeLocale = (next: string | null): void => {
        if (!isLocale(next)) {
            return;
        }

        setLocale(next);
        void patchAccount.mutateAsync({ locale: next }).catch(() => {
            notifyError(errorMessage("auth.localeSaveFailed"));
        });
    };

    if (!account) {
        return (
            <section className="space-y-4">
                <h2 className="text-lg font-semibold">{translate("settings.accountTitle")}</h2>
                <p className="text-muted-foreground">{translate("common.loading")}</p>
            </section>
        );
    }

    const name = nameEdit ?? account.name;
    const languages = [
        {
            label: translate("settings.languageJa"),
            value: "ja"
        },
        {
            label: translate("settings.languageEn"),
            value: "en"
        }
    ] as const;

    return (
        <section className="space-y-4">
            <h2 className="text-lg font-semibold">{translate("settings.accountTitle")}</h2>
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
            <div className="space-y-2">
                <p className="text-sm font-medium">{translate("settings.languageLabel")}</p>
                <Select items={languages} onValueChange={changeLocale} value={locale}>
                    <SelectTrigger aria-label={translate("settings.languageLabel")} className="w-40">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {languages.map((language) => (
                            <SelectItem key={language.value} value={language.value}>
                                {language.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <ReaderModeSettings />
            <SwipeActionSettings />
        </section>
    );
};

export { AccountSettings };
