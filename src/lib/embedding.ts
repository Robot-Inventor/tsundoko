import { embeddingDimensions } from "../db/schema";
import { env } from "../env";
import { httpStatus } from "./http";
import { runOutbound } from "./serverNetwork";
import { type } from "arktype";

const textStart = 0;
const requestTimeoutMs = 3000;
const maxContentLength = 6000;
const maxEmbeddingInputLength = 8000;

const embeddingResponse = type({ data: type({ embedding: "number[]" }).array() });

const embeddingsEnabled = Boolean(env.EMBEDDING_API_KEY);

const embeddingInput = ({
    content,
    description,
    tags = [],
    title
}: {
    content: string | null;
    description: string | null;
    tags?: string[];
    title: string;
}): string =>
    [title, description, content?.slice(textStart, maxContentLength), tags.length ? `Tags: ${tags.join(", ")}` : null]
        .filter((part) => part?.trim())
        .join("\n");

const embed = async (text: string, key: string): Promise<number[] | null> => {
    const apiKey = env.EMBEDDING_API_KEY;

    if (!apiKey) return null;

    try {
        const response = await runOutbound(key, () =>
            fetch(`${env.EMBEDDING_BASE_URL.replace(/\/+$/u, "")}/embeddings`, {
                body: JSON.stringify({
                    input: text.slice(textStart, maxEmbeddingInputLength),
                    model: env.EMBEDDING_MODEL
                }),
                headers: {
                    authorization: `Bearer ${apiKey}`,
                    "content-type": "application/json"
                },
                method: "POST",
                signal: AbortSignal.timeout(requestTimeoutMs)
            })
        );

        if (response.status !== httpStatus.ok) {
            await response.body?.cancel();
            // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
            console.warn("Embedding request failed with status", response.status);

            return null;
        }

        const parsed = embeddingResponse(await response.json());

        if (parsed instanceof type.errors) return null;

        const vector = parsed.data[0]?.embedding;

        if (vector?.length !== embeddingDimensions) {
            // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
            console.warn("Embedding dimensions do not match the bookmarks column.");

            return null;
        }

        return vector;
    } catch (error) {
        // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
        console.warn("Embedding request failed:", error);

        return null;
    }
};

export { embed, embeddingInput, embeddingsEnabled };
