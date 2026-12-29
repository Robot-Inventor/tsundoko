import type { Account } from "../lib/tagClient";
import { AccountAvatarForm } from "./AccountAvatarForm";
import { AccountLanguageSettings } from "./AccountLanguageSettings";
import { AccountNameForm } from "./AccountNameForm";
import type { ReactNode } from "react";

const AccountSettings = ({ account }: { account: Account }): ReactNode => (
    <div className="divide-y">
        <AccountAvatarForm account={account} />
        <AccountNameForm account={account} />
        <AccountLanguageSettings />
    </div>
);

export { AccountSettings };
