import type { ReactNode } from "react";

const SettingsSection = ({
    children,
    description,
    title
}: {
    children: ReactNode;
    description?: string;
    title: string;
}): ReactNode => (
    <section className="space-y-3">
        <div className="space-y-1">
            <h2 className="text-base font-semibold">{title}</h2>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {children}
    </section>
);

export { SettingsSection };
