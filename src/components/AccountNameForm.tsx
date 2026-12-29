import { type ReactNode, useState } from "react";
import type { Account } from "../lib/tagClient";
import { AccountNameDialog } from "./AccountNameDialog";
import { Button } from "./ui/button";
import { PencilIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

const AccountNameForm = ({ account }: { account: Account }): ReactNode => {
    const [editing, setEditing] = useState(false);
    const { t: translate } = useTranslation();

    return (
        <>
            <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium">{translate("auth.usernameLabel")}</p>
                <div className="flex min-w-0 items-center gap-1">
                    <p className="truncate" title={account.name}>
                        {account.name}
                    </p>
                    <Button
                        aria-label={translate("settings.usernameEditTitle")}
                        onClick={() => {
                            setEditing(true);
                        }}
                        size="icon-sm"
                        variant="ghost"
                    >
                        <PencilIcon aria-hidden="true" />
                    </Button>
                </div>
            </div>
            <AccountNameDialog
                accountName={account.name}
                onClose={() => {
                    setEditing(false);
                }}
                open={editing}
            />
        </>
    );
};

export { AccountNameForm };
