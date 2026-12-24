import { type ReactNode, useEffect, useRef, useState } from "react";
import { type ShareOutcome, useShareBookmarks } from "../hooks/useBookmarkMutations";
import { notifyError, notifyInfo, notifySuccess } from "../lib/client";
import { useLoaderData, useNavigate, useSearch } from "@tanstack/react-router";
import { LoaderCircleIcon } from "lucide-react";
import { ShareConfirmDialog } from "./ShareConfirmDialog";
import type { TFunction } from "i18next";
import { useLoginRedirect } from "../hooks/useLoginRedirect";
import { useTranslation } from "react-i18next";

const initialDoneCount = 0;
const oneBasedOffset = 1;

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

const SharePage = (): ReactNode => {
    const { requiresConfirmation, urls } = useLoaderData({ from: "/app/share" });
    const { tags } = useSearch({ from: "/app/share" });
    const navigate = useNavigate();
    const redirectToLogin = useLoginRedirect();
    const { mutateAsync: shareBookmarks } = useShareBookmarks();
    const [confirmed, setConfirmed] = useState(!requiresConfirmation);
    const [done, setDone] = useState(initialDoneCount);
    const [tagNames, setTagNames] = useState<string[]>(tags ? [tags] : []);
    const started = useRef(false);
    const answered = useRef(false);
    const waitsForConfirmation = requiresConfirmation && Boolean(urls.length) && !confirmed;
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
            <ShareConfirmDialog
                onCancel={cancel}
                onConfirm={confirm}
                setTagNames={setTagNames}
                tagNames={tagNames}
                translate={translate}
                urls={urls}
            />
        );
    }

    if (!urls.length) {
        return null;
    }

    return (
        <div className="flex flex-col items-center gap-3 py-24">
            <LoaderCircleIcon aria-hidden="true" className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground" role="status">
                {translate("share.adding", {
                    current: Math.min(done + oneBasedOffset, urls.length),
                    total: urls.length
                })}
            </p>
        </div>
    );
};

export { SharePage };
