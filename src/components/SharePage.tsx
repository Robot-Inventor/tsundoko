import { type ReactNode, useEffect, useRef, useState } from "react";
import type { ShareLoaderData, ShareSearch } from "../routes/_app.share";
import { type ShareRequest, resolveShareRequest } from "../lib/share";
import { notifyError, notifyInfo, notifySuccess } from "../lib/client";
import { useLoaderData, useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import { LoaderCircleIcon } from "lucide-react";
import { ShareConfirmDialog } from "./ShareConfirmDialog";
import { useShareBookmarks } from "../hooks/useBookmarkMutations";
import { useSignInRedirect } from "../hooks/useSignInRedirect";
import { useTranslation } from "react-i18next";

const initialDoneCount = 0;
const oneBasedOffset = 1;

const ShareLoading = ({ label }: { label: string }): ReactNode => (
    <div className="flex flex-col items-center gap-3 py-24">
        <LoaderCircleIcon aria-hidden="true" className="size-6 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground" role="status">
            {label}
        </p>
    </div>
);

const useShareRequest = (
    loaderData: ShareLoaderData,
    search: ShareSearch,
    state: { internalShare?: boolean | undefined; pendingShareId?: string | undefined }
): { confirmed: boolean; request: ShareRequest | null; setConfirmed: (value: boolean) => void } => {
    const [clientRequest, setClientRequest] = useState<ShareRequest | null>(null);
    const [confirmed, setConfirmed] = useState(false);
    const resolvedOnClient = useRef(false);

    useEffect(() => {
        if (!loaderData.clientResolve || resolvedOnClient.current) return;

        resolvedOnClient.current = true;
        const resolved = resolveShareRequest({ deps: search, state });

        setClientRequest(resolved);
        setConfirmed(!resolved.requiresConfirmation);
    }, [loaderData.clientResolve, search, state]);

    const request = loaderData.clientResolve
        ? clientRequest
        : {
              requiresConfirmation: loaderData.requiresConfirmation,
              urls: loaderData.urls
          };

    return {
        confirmed,
        request,
        setConfirmed
    };
};

const SharePage = (): ReactNode => {
    const loaderData = useLoaderData({ from: "/_app/share" });
    const search = useSearch({ from: "/_app/share" });
    const location = useLocation();
    const navigate = useNavigate();
    const redirectToSignIn = useSignInRedirect();
    const { mutateAsync: shareBookmarks } = useShareBookmarks();
    const { confirmed, request, setConfirmed } = useShareRequest(loaderData, search, location.state);
    const [done, setDone] = useState(initialDoneCount);
    const [tagNames, setTagNames] = useState<string[]>(search.tags ? [search.tags] : []);
    const started = useRef(false);
    const answered = useRef(false);
    const { t: translate } = useTranslation();
    const { requiresConfirmation, urls } = request ?? {
        requiresConfirmation: false,
        urls: []
    };

    const waitsForConfirmation = Boolean(request) && requiresConfirmation && Boolean(urls.length) && !confirmed;

    useEffect(() => {
        if (!request) return;
        if (started.current || waitsForConfirmation) return;

        started.current = true;

        if (!urls.length) {
            notifyError(translate("share.noUrls"));
            void navigate({ replace: true, to: "/" });

            return;
        }

        void (async (): Promise<void> => {
            const outcome = await shareBookmarks({ onDone: setDone, redirectToSignIn, tagNames, urls });

            if (!outcome) return;

            if (window.location.pathname === "/share") {
                await navigate({ replace: true, to: "/" });
            }

            const separator = translate("common.summarySeparator");
            const summary = [
                outcome.added && translate("share.summaryAdded", { count: outcome.added }),
                outcome.duplicate && translate("share.summaryDuplicate", { count: outcome.duplicate }),
                outcome.failed && translate("share.summaryFailed", { count: outcome.failed })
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
        })();
    }, [navigate, redirectToSignIn, request, shareBookmarks, tagNames, translate, urls, waitsForConfirmation]);

    if (!request) return <ShareLoading label={translate("common.loading")} />;

    if (waitsForConfirmation) {
        return (
            <ShareConfirmDialog
                onCancel={() => {
                    if (answered.current) return;

                    answered.current = true;
                    void navigate({ replace: true, to: "/" });
                }}
                onConfirm={() => {
                    answered.current = true;
                    setConfirmed(true);
                }}
                setTagNames={setTagNames}
                tagNames={tagNames}
                translate={translate}
                urls={urls}
            />
        );
    }

    if (!urls.length) return null;

    return (
        <ShareLoading
            label={translate("share.adding", {
                current: Math.min(done + oneBasedOffset, urls.length),
                total: urls.length
            })}
        />
    );
};

export { SharePage };
