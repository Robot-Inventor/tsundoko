import { type ReactNode, useRef, useState } from "react";
import type { Account } from "../lib/tagClient";
import { AccountAvatar } from "./AccountMenu";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { errorMessage } from "../lib/i18n";
import { notifySuccess } from "../lib/client";
import { useTranslation } from "react-i18next";
import { useUpdateAvatar } from "../hooks/useAccount";

const AccountAvatarForm = ({ account }: { account: Account }): ReactNode => {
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
        <div className="space-y-3 py-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium">{translate("settings.avatarLabel")}</p>
                <div className="flex flex-wrap items-center gap-3">
                    <AccountAvatar account={account} size="lg" />
                    <div className="flex flex-wrap gap-2">
                        <Button
                            disabled={updateAvatar.isPending}
                            onClick={() => fileInput.current?.click()}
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
                                variant="ghost"
                            >
                                {translate("settings.useGravatar")}
                            </Button>
                        ) : null}
                    </div>
                </div>
                <input
                    accept="image/png,image/jpeg,image/webp"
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
            <FormError>{avatarError}</FormError>
        </div>
    );
};

export { AccountAvatarForm };
