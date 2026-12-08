import { type AccountContextValue, useAccountState } from "../hooks/useAccount";
import { useEffect, useRef } from "react";
import { useLocale } from "../hooks/useLocale";

const useLayoutAccount = (): AccountContextValue => {
    const accountState = useAccountState();
    const accountLocale = accountState.account?.locale;
    const { locale, setLocale } = useLocale();
    const appliedAccountLocale = useRef(false);
    useEffect(() => {
        if (accountLocale && !appliedAccountLocale.current) {
            appliedAccountLocale.current = true;

            if (accountLocale !== locale) {
                setLocale(accountLocale);
            }
        }
    }, [accountLocale, locale, setLocale]);

    return accountState;
};

export { useLayoutAccount };
