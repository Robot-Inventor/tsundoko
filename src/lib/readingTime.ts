const cjkCharsPerMinute = 653;
const latinWordsPerMinute = 238;
const minimumMinutes = 1;
const noMatches = 0;

const cjkCharPattern = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/gu;
const wordPattern = /\S+/gu;
const hasLatinLetter = /[A-Za-z\u00c0-\u024f]/u;

const countCjkChars = (content: string): number => content.match(cjkCharPattern)?.length ?? noMatches;

const countLatinWords = (content: string): number =>
    (content.replace(cjkCharPattern, " ").match(wordPattern) ?? []).filter((token) => hasLatinLetter.test(token))
        .length;

const calculateReadingTimeMinutes = (content: string): number => {
    const minutes = countCjkChars(content) / cjkCharsPerMinute + countLatinWords(content) / latinWordsPerMinute;

    return Math.max(minimumMinutes, Math.ceil(minutes));
};

const readingTimeFromContent = (content: string | null): number | null =>
    content === null ? null : calculateReadingTimeMinutes(content);

export { calculateReadingTimeMinutes, readingTimeFromContent };
