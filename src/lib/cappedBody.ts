const readCappedBody = async (body: ReadableStream<Uint8Array>, maxBytes: number): Promise<Buffer> => {
    const chunks: Uint8Array[] = [];
    let size = 0;

    for await (const chunk of body) {
        size += chunk.byteLength;

        if (size > maxBytes) {
            throw new Error("Response body exceeded its size limit");
        }

        chunks.push(chunk);
    }

    return Buffer.concat(chunks, size);
};

export { readCappedBody };
