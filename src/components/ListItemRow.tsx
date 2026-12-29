import type { ReactNode } from "react";

const ListItemRow = ({ action, children }: { action?: ReactNode; children: ReactNode }): ReactNode => (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 flex-1 space-y-1">{children}</div>
        {action}
    </li>
);

export { ListItemRow };
