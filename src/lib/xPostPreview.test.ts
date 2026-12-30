import { expect, it } from "vitest";
import { renderXPost } from "./xPostPreview";
import sharp from "sharp";

const preview = {
    content: null,
    description: "こんにちは",
    faviconUrl: null,
    siteName: "X",
    thumbnailUrl: null,
    title: "テスト (@test_user) on X"
} as const;

it("renders a Xeet PNG from X metadata without an image", async () => {
    const result = await renderXPost(preview);

    expect(result?.siteName).toBe("X (@test_user)");
    expect(result?.title).toBe(preview.description);
    expect((await sharp(result?.png).metadata()).format).toBe("png");
});

it("skips an X error page without an author", async () => {
    expect(await renderXPost({ ...preview, title: "Post Not Found" })).toBeNull();
});
