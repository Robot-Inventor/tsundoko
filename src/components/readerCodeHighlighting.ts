import "./readerCodeHighlighting.css";
import { type RefObject, useEffect, useRef } from "react";
import { githubDark, githubLight } from "@pierre/highlights/themes";
import { resolveRelativeUrls, withKnownImageDimensions } from "../lib/readerImages";
import type { CodeOptions } from "@pierre/words/react";
import { createHighlightsPlugin } from "@pierre/words/highlights";

const grammarHighlighter = createHighlightsPlugin({
    defaultColor: false,
    themes: {
        dark: githubDark,
        light: githubLight
    }
});

const readerCodePlugins = {
    code: {
        highlight(options: CodeOptions): string | null {
            return (
                grammarHighlighter
                    .highlight(options)
                    ?.replaceAll(/<span style="(?<theme>--hls-[^"]+)"/gu, '<span data-reader-theme="$1"') ?? null
            );
        }
    }
} as const;

const unlabelledCode = '.reader-markdown [data-markdown="code-block"] code:not([class]) > [data-markdown="code-lines"]';

const highlightCode = async (blocks: NodeListOf<Element>, signal: AbortSignal): Promise<void> => {
    const lexer = await import("gpu-lexer").catch(() => null);
    if (!lexer || signal.aborted) return;

    await Promise.allSettled(
        Array.from(blocks, async (block) => {
            const code = block.textContent;
            const spans = await lexer.parse(code);
            const stale = !block.isConnected || block.textContent !== code;
            if (signal.aborted || stale) return;

            const tokens = document.createDocumentFragment();

            for (const { end, start, type } of spans) {
                const text = code.slice(start, end);

                if (type === "plain") {
                    tokens.append(text);
                } else {
                    const token = document.createElement("span");
                    token.dataset["readerToken"] = type;
                    token.textContent = text;
                    tokens.append(token);
                }
            }

            if (tokens.textContent === code) {
                block.replaceChildren(tokens);
            }
        })
    );
};

const useReaderCodeHighlighting = (content: string | null): RefObject<HTMLElement | null> => {
    const articleRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const article = articleRef.current;
        if (!article) return;

        for (const token of article.querySelectorAll<HTMLElement>(".reader-markdown [data-reader-theme]")) {
            const declarations = token.dataset["readerTheme"]?.split(";") ?? [];

            for (const declaration of declarations) {
                const [property, value] = declaration.split(":");

                if (property?.startsWith("--hls-") && value) {
                    token.style.setProperty(property, value);
                }
            }
        }

        const blocks = article.querySelectorAll(unlabelledCode);
        if (!("gpu" in navigator) || !blocks.length) return;

        const controller = new AbortController();
        void highlightCode(blocks, controller.signal);

        return (): void => {
            controller.abort();
        };
    }, [content]);

    return articleRef;
};

export { readerCodePlugins, resolveRelativeUrls, useReaderCodeHighlighting, withKnownImageDimensions };
