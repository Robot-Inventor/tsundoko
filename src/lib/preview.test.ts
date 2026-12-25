import { type PreviewData, getPreview } from "./preview";
import { afterEach, expect, it, vi } from "vitest";

const encoded = (value: string): Buffer => Buffer.from(value, "base64");
const html = (content: string): Uint8Array<ArrayBuffer> => Uint8Array.from(Buffer.from(content));

const shiftJisTitle = encoded("g0GDdINIgVuDX4OTg1iCxot7lnuWzoLGg1KBW4NogsmCwoKigsQ=");
const shiftJisParagraph = encoded(
    "g0GDdINIgVuDX4OTg1iCxoKigqSNbIKmgqmCvYLwgrKRtpJtgr6C64KkgqmBQpBsgqqKwourgvCURpJtgrWCxIKigq2OZJFngt2CyYLCgqKCxI1sgqaCxILdguaCpIFC"
);

const eucJpTitle = encoded("paKl1aWpobylwKXzpbmkyLXcy9zM0KTIpbOhvKXJpMukxKSkpMY=");
const eucJpParagraph = encoded(
    "paKl1aWpobylwKXzpbmkyKSkpKa5zaSopKukv6TypLTCuMPOpMCk7aSmpKuho7/NpKy0xLatpPLHp8POpLekxqSkpK+7xcHIpN+ky6TEpKSkxrnNpKikxqTfpOikpqGj"
);

const utf8Title = "アフォーダンスと宮本茂とコードについて";
const utf8Paragraph =
    "アフォーダンスという考えかたをご存知だろうか。人が環境を認知していく仕組みについて考えてみよう。";

const articleHtml = (title: Buffer, paragraph: Buffer): Uint8Array<ArrayBuffer> =>
    Uint8Array.from(
        Buffer.concat([
            Buffer.from("<html><head><title>"),
            title,
            Buffer.from("</title></head><body><article><p>"),
            ...Array.from({ length: 15 }, () => paragraph),
            Buffer.from("</p></article></body></html>")
        ])
    );

const htmlResponse = (body: Uint8Array<ArrayBuffer>, contentType: string): Response =>
    new Response(body, { headers: new Headers({ "content-type": contentType }) });

const previewFrom = async (body: Uint8Array<ArrayBuffer>, contentType: string): Promise<PreviewData> => {
    vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(htmlResponse(body, contentType)))
    );

    const { preview } = await getPreview(new URL("http://93.184.216.34/article"));

    return preview;
};

afterEach(() => {
    vi.unstubAllGlobals();
});

it.each([
    ["Shift_JIS", shiftJisTitle, shiftJisParagraph],
    ["EUC-JP", eucJpTitle, eucJpParagraph],
    ["UTF-8", Buffer.from(utf8Title), Buffer.from(utf8Paragraph)]
])("getPreview decodes %s HTML without a charset declaration", async (encoding, title, paragraph) => {
    const preview = await previewFrom(articleHtml(title, paragraph), "text/html");

    expect(preview.title).toBe(utf8Title);
    expect(preview.content).toContain("アフォーダンスという考えかたをご存知だろうか。");
    expect(preview.content).not.toContain("\uFFFD");
});

it.each([
    ["text/html; charset=windows-1252", ""],
    ["text/html", '<meta charset="windows-1252">'],
    ["text/html", '<meta http-equiv="Content-Type" content="text/html; charset=windows-1252">'],
    ["text/html; charset=windows-1252", '<meta charset="utf-8">']
])("getPreview honors charset declarations over detection: %s %s", async (contentType, prefix) => {
    const preview = await previewFrom(html(`<html><head>${prefix}<title>caf\u00e9</title></head></html>`), contentType);
    expect(preview.title).toBe("caf\u00c3\u00a9");
});

it("getPreview honors a UTF-8 BOM over conflicting HTTP and HTML charsets", async () => {
    const preview = await previewFrom(
        html('\uFEFF<html><head><meta charset="windows-1252"><title>日本語</title></head></html>'),
        "text/html; charset=windows-1252"
    );

    expect(preview.title).toBe("日本語");
});
