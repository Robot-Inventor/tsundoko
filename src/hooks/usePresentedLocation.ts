import { type RegisteredRouter, type RouterState, useRouterState } from "@tanstack/react-router";

// While a navigation's loader is still running, the plain location already points at the
// destination route, but the Outlet keeps rendering the old page as the pending fallback.
// Chrome that styles the rendered page has to follow the resolved location instead, which
// only changes in the commit that swaps the rendered page. Following the plain location
// here makes the still-visible old page lose its list-page layout for one fetch: the user
// sees the page jump before the new page appears.
const usePresentedLocation = (): RouterState<RegisteredRouter["routeTree"]>["location"] =>
    useRouterState({
        select: (state) => state.resolvedLocation ?? state.location
    });

export { usePresentedLocation };
