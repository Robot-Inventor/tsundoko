import { Button } from "./ui/button";
import { DialogTrigger } from "./ui/dialog";
import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { useTranslation } from "react-i18next";

const AddBookmarkTriggers = ({ inactive }: { inactive: boolean }): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <>
            <DialogTrigger render=<Button className="hidden md:inline-flex" />>
                <PlusIcon aria-hidden="true" />
                {translate("common.add")}
            </DialogTrigger>
            <DialogTrigger
                aria-label={translate("bookmark.addTitle")}
                inert={inactive}
                render=<Button
                    className={cn(
                        "fixed right-6 bottom-[calc(1.5rem_+_env(safe-area-inset-bottom))] z-40 size-14 rounded-full shadow-lg transition-[opacity,scale] duration-200 md:hidden",
                        inactive && "scale-50 opacity-0"
                    )}
                    size="icon"
                />
            >
                <PlusIcon aria-hidden="true" className="size-6" />
            </DialogTrigger>
        </>
    );
};

export { AddBookmarkTriggers };
