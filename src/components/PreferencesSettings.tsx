import type { ReactNode } from "react";
import { ReaderModeSettings } from "./ReaderModeSettings";
import { SwipeActionSettings } from "./SwipeActionSettings";

const PreferencesSettings = (): ReactNode => (
    <div className="divide-y">
        <ReaderModeSettings />
        <SwipeActionSettings />
    </div>
);

export { PreferencesSettings };
