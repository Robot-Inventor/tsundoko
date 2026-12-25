import { expect, it } from "vitest";
import { isAvatarType, renderAvatar } from "./imageCache";
import sharp from "sharp";

const avatarSize = 256;
const notAnImage = new Uint8Array(Buffer.from("not an image"));

it.each([
    ["accepts", "image/png", true],
    ["accepts", "IMAGE/JPEG; charset=binary", true],
    ["accepts", "image/webp", true],
    ["rejects", "image/svg+xml", false],
    ["rejects", "image/gif", false],
    ["rejects", "text/plain", false],
    ["rejects", "", false]
])("isAvatarType %s raster format %s", (behavior, contentType, expected) => {
    expect(isAvatarType(contentType)).toBe(expected);
});

it("renderAvatar crops a wide image into a square WebP data URL", async () => {
    const source = await sharp({
        create: {
            background: "#3366ff",
            channels: 3,
            height: 300,
            width: 600
        }
    })
        .png()
        .toBuffer();

    const avatarUrl = await renderAvatar(new Uint8Array(source));
    const metadata = await sharp(Buffer.from(avatarUrl.split(",")[1] ?? "", "base64")).metadata();

    expect(avatarUrl.startsWith("data:image/webp;base64,")).toBe(true);
    expect([metadata.format, metadata.width, metadata.height]).toEqual(["webp", avatarSize, avatarSize]);
});

it("renderAvatar rejects data that is not an image", () => expect(renderAvatar(notAnImage)).rejects.toThrow());
