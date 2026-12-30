import type { Author, Post } from "@xeet/core";
import type { PreviewData } from "./preview";
import { buildPostLinks } from "./xPostCards";
import { fetchValidImage } from "./imageCache";
import { loadXeet } from "@xeet/core/node";
import { regex } from "arkregex";
import sharp from "sharp";

const authorPattern = regex("^(?<name>.+) [(]@(?<handle>[a-zA-Z0-9_]+)[)]", "u");
const imageWidth = 800;
const maxImagePixels = 16_777_216;
const renderWidth = 390;
const renderDpr = 2;
const maxXPostTitleLength = 100;
const maxThumbnailBytes = 5_242_880;
const textStart = 0;

const titleSegmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });

interface XPostThumbnail {
    description: string | null;
    png: Uint8Array;
    siteName: string;
    title: string | null;
}

interface PostImage {
    data: string;
    height: number;
    width: number;
}

const loadImage = async (url: string): Promise<PostImage | null> => {
    const image = await fetchValidImage(url);

    if (!image) return null;

    const { data, info } = await sharp(image.bytes, { limitInputPixels: maxImagePixels })
        .resize({
            fit: "inside",
            height: imageWidth,
            width: imageWidth,
            withoutEnlargement: true
        })
        .png()
        .toBuffer({ resolveWithObject: true });

    return {
        data: data.toString("base64"),
        height: info.height,
        width: info.width
    };
};

const renderXPost = async ({
    title,
    description,
    thumbnailUrl,
    publishedAt
}: PreviewData): Promise<XPostThumbnail | null> => {
    const match = authorPattern.exec(title);
    const handle = match?.groups.handle;

    if (!match || !handle) return null;

    const { name } = match.groups;
    const text = description ?? "";
    const image = thumbnailUrl ? await loadImage(thumbnailUrl).catch(() => null) : null;
    const avatar = thumbnailUrl && new URL(thumbnailUrl).pathname.startsWith("/profile_images/");
    const author: Author = {
        handle,
        name
    };

    const post: Post = {
        author,
        ...(publishedAt
            ? {
                  createdAt: publishedAt.toISOString()
              }
            : {}),
        text
    };

    if (image && avatar) {
        author.avatar = image.data;
    } else if (image) {
        post.media = [
            {
                kind: "image",
                ...image
            }
        ];
    }

    if (!text && !post.media) return null;

    const xeet = await loadXeet();
    const links = await buildPostLinks(xeet, text);

    if (links) {
        post.links = links;
    }

    const { png } = xeet.render(
        {
            now: new Date().toISOString(),
            ...post
        },
        {
            dpr: renderDpr,
            theme: "dark",
            width: renderWidth
        }
    );

    if (png.byteLength > maxThumbnailBytes) throw new Error("Rendered X post thumbnail exceeded its size limit");

    return {
        description,
        png,
        siteName: `X (@${handle})`,
        title: description
            ? Array.from(titleSegmenter.segment(description), (segment) => segment.segment)
                  .slice(textStart, maxXPostTitleLength)
                  .join("")
            : null
    };
};

export { renderXPost, type XPostThumbnail };
