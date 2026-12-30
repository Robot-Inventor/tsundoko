import { createFileRoute, notFound } from "@tanstack/react-router";
import { parseReaderListSearch, readerContentQuery } from "../lib/readerData";
import type { ReactNode } from "react";
import { ReaderPage } from "../components/ReaderPage";
import { preloadAboveFoldImages } from "../lib/readerImages";
import { relatedBookmarksQuery } from "../lib/queries";
import { requireSignedIn } from "../lib/routeGuards";
import { useTranslation } from "react-i18next";

const ReaderNotFound = (): ReactNode => {
    const { t: translate } = useTranslation();

    return <p className="text-muted-foreground">{translate("reader.notFound")}</p>;
};

const Route = createFileRoute("/_app/reader/$bookmarkId")({
    beforeLoad: requireSignedIn,
    component: ReaderPage,
    loader: async ({ context, params }) => {
        const content = await context.queryClient.query(readerContentQuery(params.bookmarkId));

        // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router signals not-found results by throwing.
        if (content === null) throw notFound();

        if (content.content && typeof window !== "undefined") {
            await preloadAboveFoldImages(content.content, content.url);
        }

        await context.queryClient.query(relatedBookmarksQuery(params.bookmarkId)).catch(() => null);
    },
    notFoundComponent: ReaderNotFound,
    validateSearch: parseReaderListSearch
});

export { Route };
