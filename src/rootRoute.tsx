import { RootComponent } from "./components/RootComponent";
import { createRootRoute } from "@tanstack/react-router";

const rootRoute = createRootRoute({
    component: RootComponent
});

export { rootRoute };
