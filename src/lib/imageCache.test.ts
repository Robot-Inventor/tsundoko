import { expect, it } from "vitest";
import { faviconCacheKey, renderWebp } from "./imageCache";
import sharp from "sharp";

const largePngWidth = 1200;
const largePngHeight = 600;
const targetWidth = 800;
const expectedWebpHeight = 400;
const smallPngSize = 32;
const largerTargetWidth = 64;
const notAnImage = new Uint8Array(Buffer.from("not an image"));

const makePng = async (width: number, height: number): Promise<Uint8Array> =>
    sharp({
        create: {
            background: "#3366ff",
            channels: 3,
            height,
            width
        }
    })
        .png()
        .toBuffer();

it("renderWebp scales an image down to the target width and encodes it as WebP", async () => {
    const webp = await renderWebp(await makePng(largePngWidth, largePngHeight), targetWidth);
    const metadata = await sharp(Buffer.from(webp)).metadata();

    expect([metadata.format, metadata.width, metadata.height]).toEqual(["webp", targetWidth, expectedWebpHeight]);
});

it("renderWebp keeps an image smaller than the target width at its own size", async () => {
    const webp = await renderWebp(await makePng(smallPngSize, smallPngSize), largerTargetWidth);
    const metadata = await sharp(Buffer.from(webp)).metadata();

    expect([metadata.format, metadata.width, metadata.height]).toEqual(["webp", smallPngSize, smallPngSize]);
});

it("renderWebp rejects data that is not an image", () => expect(renderWebp(notAnImage, targetWidth)).rejects.toThrow());

it("faviconCacheKey derives one stable file name per hostname", () => {
    expect(faviconCacheKey("example.com")).toBe(faviconCacheKey("example.com"));
    expect(faviconCacheKey("example.com")).not.toBe(faviconCacheKey("example.org"));
});
