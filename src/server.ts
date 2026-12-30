import { type SecurityEnv, responseHeaders } from "./responseHeaders";
import { type StartHandler, serveAppAssets, serveShareGate, serveStartApp } from "./appServer";
import { Hono } from "hono";
import { apiPort } from "./apiPort";
import { httpStatus } from "./lib/http";

const isProduction = process.env["NODE_ENV"] === "production";

interface BuiltServerModule {
    apiApp: Hono;
    backfillReadingTimes: () => Promise<number>;
    default: StartHandler;
    runMigrations: () => Promise<void>;
}

const builtServerUrl = new URL("../dist/server/startEntry.js", import.meta.url).href;
const builtServer = isProduction
    ? // oxlint-disable-next-line react-doctor/no-dynamic-import-path -- The Start server bundle only exists after the Vite build.
      ((await import(builtServerUrl)) as BuiltServerModule)
    : null;

if (builtServer) {
    await builtServer.runMigrations();
    await builtServer.backfillReadingTimes();
}

const apiApp = builtServer?.apiApp ?? (await import("./apiApp")).apiApp;

const app = new Hono<SecurityEnv>();

app.use("*", responseHeaders);
app.use("*", serveShareGate);
app.route("/", apiApp);

if (builtServer) {
    app.get("/index.html", (context) => context.redirect("/", httpStatus.found));
    app.get("/", serveStartApp(builtServer.default));
    app.get("*", serveAppAssets);
    app.get("*", serveStartApp(builtServer.default));
}

export default {
    fetch: app.fetch,
    hostname: isProduction ? "0.0.0.0" : "127.0.0.1",
    port: apiPort
};
