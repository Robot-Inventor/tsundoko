import { LogoLink } from "./LogoLink";
import { MobileAccountMenu } from "./AccountMenu";
import type { ReactNode } from "react";
import { useAccountContext } from "../hooks/useAccount";

interface MobileMenuHeaderProps {
    onNavigate: () => void;
}

const MobileMenuHeader = ({ onNavigate }: MobileMenuHeaderProps): ReactNode => {
    const { account } = useAccountContext();

    return (
        <div className="mb-6 flex items-center justify-between gap-3 ps-6 pe-3">
            <LogoLink className="block w-1/2" onClick={onNavigate} />
            {account && <MobileAccountMenu account={account} onNavigate={onNavigate} />}
        </div>
    );
};

export { MobileMenuHeader };
