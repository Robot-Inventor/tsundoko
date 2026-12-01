import { type RegisteredRouter, type RouterState, useRouterState } from "@tanstack/react-router";

const usePresentedLocation = (): RouterState<RegisteredRouter["routeTree"]>["location"] =>
    useRouterState({
        select: (state) => state.resolvedLocation ?? state.location
    });

export { usePresentedLocation };
