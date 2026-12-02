// 読了速度の根拠:
// - CJK(日本語)の文字数: 653字/分 https://www.jstage.jst.go.jp/article/itej/72/10/72_J154/_article/-char/ja/
// - ラテン文字の単語数: 238語/分 https://www.sciencedirect.com/science/article/abs/pii/S0749596X19300786

const cjkCharsPerMinute = 653;
const latinWordsPerMinute = 238;
const minimumMinutes = 1;
const noMatches = 0;

// ひらがな・カタカナ・CJK統合漢字・CJK互換漢字。句読点や記号は読了時間に数えない。
const cjkCharPattern = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/gu;
const wordPattern = /\S+/gu;
const hasLatinLetter = /[A-Za-z\u00c0-\u024f]/u;

const countCjkChars = (content: string): number => content.match(cjkCharPattern)?.length ?? noMatches;

const countLatinWords = (content: string): number =>
    // CJK文字を空白へ置き換えてから数えることで、「testです」のような混在トークンの二重計上を避ける。
    (content.replace(cjkCharPattern, " ").match(wordPattern) ?? []).filter((token) => hasLatinLetter.test(token))
        .length;

const calculateReadingTimeMinutes = (content: string): number => {
    const minutes = countCjkChars(content) / cjkCharsPerMinute + countLatinWords(content) / latinWordsPerMinute;

    return Math.max(minimumMinutes, Math.ceil(minutes));
};

const readingTimeFromContent = (content: string | null): number | null =>
    content === null ? null : calculateReadingTimeMinutes(content);

export { calculateReadingTimeMinutes, readingTimeFromContent };
