import { configDefaults, defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import { apiPort } from "./src/apiPort.ts";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

// ArkType 2 probes eval support before it reads any jitless config, and the blocked attempt is
// reported as a CSP violation even though it is caught. Make the probe report a restricted
// environment so validation stays interpreted. https://github.com/arktypeio/arktype/issues/1473
const arktypeCspProbe = {
    name: "arktype-csp-probe",
    transform(code, id): string | undefined {
        if (!id.includes("@ark/util/out/functions.js")) {
            return;
        }

        return code.replace('new Function("return false")()', "true");
    }
} as const satisfies Plugin;

const integrationTests = "**/*.integration.test.ts";

export default defineConfig({
    plugins: [
        tanstackStart({
            router: {
                routeTreeFileHeader: ["/* eslint-disable */", "// @ts-nocheck", "// noinspection JSUnusedGlobalSymbols"]
            },
            server: {
                entry: "./startEntry.ts"
            }
        }),
        react({ compiler: true }),
        tailwindcss(),
        arktypeCspProbe
    ],
    server: {
        headers: {
            "accept-ch": "Sec-CH-Prefers-Color-Scheme"
        },
        proxy: {
            "/api": `http://127.0.0.1:${String(apiPort)}`,
            "/manifest.webmanifest": `http://127.0.0.1:${String(apiPort)}`
        }
    },
    test: {
        projects: [
            {
                extends: true,
                test: {
                    exclude: [...configDefaults.exclude, integrationTests],
                    name: "unit",
                    pool: "vmForks"
                }
            },
            {
                extends: true,
                test: {
                    globalSetup: "./src/db/testDatabaseSetup.ts",
                    include: [integrationTests],
                    name: "integration"
                }
            }
        ]
    }
});
