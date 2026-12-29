import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

interface LogoLinkProps {
    className?: string;
    onClick?: () => void;
}

const LogoLink = ({ className, onClick }: LogoLinkProps): ReactNode => (
    <Link className={className} onClick={onClick} to="/">
        <img alt="Tsundoko" className="block h-auto w-full" height={370} src="/logo.svg" width={1666} />
    </Link>
);

export { LogoLink };
