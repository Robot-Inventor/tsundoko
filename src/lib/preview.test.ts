import { afterEach, describe, expect, it, vi } from "vitest";
import { getPreview } from "./preview";

// Fixed Shift_JIS bytes keep the regression independent of the production decoder.
const shiftJisTitle = Buffer.from("g0GDdINIgVuDX4OTg1iCxot7lnuWzoLGg1KBW4NogsmCwoKigsQ=", "base64");
const shiftJisParagraph = Buffer.from(
    "g0GDdINIgVuDX4OTg1iCxoKigqSNbIKmgqmCvYLwgrKRtpJtgr6C64KkgqmBQpBsgqqKwourgvCURpJtgrWCxIKigq2OZJFngt2CyYLCgqKCxI1sgqaCxILdguaCpIFC",
    "base64"
);

const eucJpTitle = Buffer.from("paKl1aWpobylwKXzpbmkyLXcy9zM0KTIpbOhvKXJpMukxKSkpMY=", "base64");
const eucJpParagraph = Buffer.from(
    "paKl1aWpobylwKXzpbmkyKSkpKa5zaSopKukv6TypLTCuMPOpMCk7aSmpKuho7/NpKy0xLatpPLHp8POpLekxqSkpK+7xcHIpN+ky6TEpKSkxrnNpKikxqTfpOikpqGj",
    "base64"
);

const articleHtml = (title: Buffer, paragraph: Buffer): Uint8Array<ArrayBuffer> =>
    Uint8Array.from(
        Buffer.concat([
            Buffer.from("<html><head><title>"),
            title,
            Buffer.from("</title></head><body><article><p>"),
            // Readability needs an article-length paragraph to extract the body.
            ...Array.from({ length: 15 }, () => paragraph),
            Buffer.from("</p></article></body></html>")
        ])
    );

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("getPreview without charset declarations", () => {
    it.each([
        {
            encoding: "Shift_JIS",
            paragraph: shiftJisParagraph,
            title: shiftJisTitle
        },
        {
            encoding: "EUC-JP",
            paragraph: eucJpParagraph,
            title: eucJpTitle
        },
        {
            encoding: "UTF-8",
            paragraph: Buffer.from(
                "アフォーダンスという考えかたをご存知だろうか。人が環境を認知していく仕組みについて考えてみよう。"
            ),
            title: Buffer.from("アフォーダンスと宮本茂とコードについて")
        }
    ])(
        "reads the title and article from $encoding HTML without a charset declaration",
        async ({ paragraph, title }) => {
            vi.stubGlobal(
                "fetch",
                vi.fn(() =>
                    Promise.resolve(
                        new Response(articleHtml(title, paragraph), {
                            headers: {
                                "content-type": "text/html"
                            }
                        })
                    )
                )
            );

            // A literal IP keeps the stubbed fetch free of DNS lookups, as in publicAddress.test.ts.
            const { preview } = await getPreview(new URL("http://93.184.216.34/article"));

            expect(preview.title).toBe("アフォーダンスと宮本茂とコードについて");
            expect(preview.content).toContain("アフォーダンスという考えかたをご存知だろうか。");
            expect(preview.content).not.toContain("\uFFFD");
        }
    );
});

describe("getPreview with charset declarations", () => {
    it.each([
        {
            contentType: "text/html; charset=windows-1252",
            prefix: ""
        },
        {
            contentType: "text/html",
            prefix: '<meta charset="windows-1252">'
        },
        {
            contentType: "text/html",
            prefix: '<meta http-equiv="Content-Type" content="text/html; charset=windows-1252">'
        },
        {
            contentType: "text/html; charset=windows-1252",
            prefix: '<meta charset="utf-8">'
        }
    ])("honors charset declarations over detection: $contentType $prefix", async ({ contentType, prefix }) => {
        // These bytes also form valid UTF-8; the explicit declaration must win over detection.
        vi.stubGlobal(
            "fetch",
            vi.fn(() =>
                Promise.resolve(
                    new Response(Buffer.from(`<html><head>${prefix}<title>caf\u00e9</title></head></html>`), {
                        headers: {
                            "content-type": contentType
                        }
                    })
                )
            )
        );

        const { preview } = await getPreview(new URL("http://93.184.216.34/article"));

        expect(preview.title).toBe("caf\u00c3\u00a9");
    });

    it("honors a UTF-8 BOM over conflicting HTTP and HTML charsets", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(() =>
                Promise.resolve(
                    new Response(
                        Buffer.from(
                            '\uFEFF<html><head><meta charset="windows-1252"><title>日本語</title></head></html>'
                        ),
                        {
                            headers: {
                                "content-type": "text/html; charset=windows-1252"
                            }
                        }
                    )
                )
            )
        );

        const { preview } = await getPreview(new URL("http://93.184.216.34/article"));

        expect(preview.title).toBe("日本語");
    });
});
