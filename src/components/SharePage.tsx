// oxlint-disable import/max-dependencies -- The share page wires the confirmation form and the add loop.
// oxlint-disable no-magic-numbers
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type ShareOutcome, useShareBookmarks } from "../hooks/useShareBookmarks";
import { notifyError, notifyInfo, notifySuccess } from "../lib/appToast";
import { useLoaderData, useNavigate, useSearch } from "@tanstack/react-router";
import { Button } from "./ui/button";
import { LoaderCircleIcon } from "lucide-react";
import type { TFunction } from "i18next";
import { TagInput } from "./TagInput";
import { useLoginRedirect } from "../hooks/useLoginRedirect";
import { useTranslation } from "react-i18next";

const reportOutcome = (outcome: ShareOutcome, translate: TFunction): void => {
    const separator = translate("common.summarySeparator");
    const summary = [
        outcome.added ? translate("share.summaryAdded", { count: outcome.added }) : "",
        outcome.duplicate ? translate("share.summaryDuplicate", { count: outcome.duplicate }) : "",
        outcome.failed ? translate("share.summaryFailed", { count: outcome.failed }) : ""
    ]
        .filter(Boolean)
        .join(separator);

    if (outcome.failed) {
        notifyError(summary);
    } else if (outcome.duplicate && !outcome.added) {
        notifyInfo(summary);
    } else {
        notifySuccess(summary);
    }
};

// oxlint-disable-next-line max-lines-per-function -- The page keeps the run, its progress, and the confirmation answer together.
const SharePage = (): ReactNode => {
    const { requiresConfirmation, urls } = useLoaderData({ from: "/share" });
    const { tags } = useSearch({ from: "/share" });
    const navigate = useNavigate();
    const redirectToLogin = useLoginRedirect();
    const { mutateAsync: shareBookmarks } = useShareBookmarks();
    const [confirmed, setConfirmed] = useState(!requiresConfirmation);
    const [done, setDone] = useState(0);
    const [tagNames, setTagNames] = useState<string[]>(tags ? [tags] : []);
    const started = useRef(false);
    const answered = useRef(false);
    const waitsForConfirmation = requiresConfirmation && urls.length > 0 && !confirmed;
    const { t: translate } = useTranslation();

    const cancel = (): void => {
        if (answered.current) {
            return;
        }

        answered.current = true;
        void navigate({ replace: true, to: "/" });
    };

    const confirm = (): void => {
        answered.current = true;
        setConfirmed(true);
    };

    useEffect(() => {
        if (started.current || waitsForConfirmation) {
            return;
        }

        started.current = true;

        if (!urls.length) {
            notifyError(translate("share.noUrls"));
            void navigate({ replace: true, to: "/" });

            return;
        }

        void (async (): Promise<void> => {
            const outcome = await shareBookmarks({ onDone: setDone, redirectToLogin, tagNames, urls });

            if (!outcome) {
                return;
            }

            if (window.location.pathname === "/share") {
                await navigate({ replace: true, to: "/" });
            }

            reportOutcome(outcome, translate);
        })();
    }, [navigate, redirectToLogin, shareBookmarks, tagNames, translate, urls, waitsForConfirmation]);

    if (waitsForConfirmation) {
        return (
            <Dialog
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        cancel();
                    }
                }}
                open
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{translate("share.confirmTitle")}</DialogTitle>
                        <DialogDescription>
                            {translate("share.confirmDescription", { count: urls.length })}
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="max-h-60 space-y-1 overflow-y-auto">
                        {urls.map((url) => (
                            <li className="wrap-anywhere" key={url}>
                                {url}
                            </li>
                        ))}
                    </ul>
                    <TagInput onChange={setTagNames} value={tagNames} />
                    <DialogFooter className="flex-row justify-end">
                        <Button onClick={cancel} type="button" variant="outline">
                            {translate("common.cancel")}
                        </Button>
                        <Button onClick={confirm} type="button">
                            {translate("common.add")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        );
    }

    if (!urls.length) {
        return null;
    }

    return (
        <div className="flex flex-col items-center gap-3 py-24">
            <LoaderCircleIcon aria-hidden="true" className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground" role="status">
                {translate("share.adding", { current: Math.min(done + 1, urls.length), total: urls.length })}
            </p>
        </div>
    );
};

export { SharePage };
