import { Readability, isProbablyReaderable } from "@mozilla/readability";
import rehypeSanitize, { type Options, defaultSchema } from "rehype-sanitize";
import { parseHTML } from "linkedom";
import rehypeParse from "rehype-parse";
import rehypeRemark from "rehype-remark";
import remarkGfm from "remark-gfm";
import remarkStringify from "remark-stringify";
import { unified } from "unified";

const maxContentLength = 100_000;
const textStart = 0;

const sanitizeSchema: Options = {
    ...defaultSchema,
    protocols: {
        cite: ["http", "https", "mailto"],
        href: ["http", "https", "mailto"],
        src: ["http", "https", "mailto"]
    }
};

const htmlToMarkdown = unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeRemark)
    .use(remarkGfm)
    .use(remarkStringify);

const articleMarkdown = async (html: string): Promise<string | null> => {
    const markdown = String(await htmlToMarkdown.process(html)).trim();

    return markdown ? markdown.slice(textStart, maxContentLength) : null;
};

const extractArticleContent = async (html: string): Promise<string | null> => {
    try {
        const { document } = parseHTML(html);

        if (!isProbablyReaderable(document)) {
            return null;
        }

        const article = new Readability(document, { keepClasses: true }).parse();

        if (!article?.content) {
            return null;
        }

        return await articleMarkdown(article.content);
    } catch {
        return null;
    }
};

export { articleMarkdown, extractArticleContent };
