import { type TagRuleCondition, type TagRuleInput, evaluateTagRules, isOperatorAllowed } from "./tagRuleMatcher";
import { describe, expect, it } from "vitest";

type Field = TagRuleCondition["field"];
type Operator = TagRuleCondition["operator"];

const cond = (field: Field, value: string, operator: Operator = "contains"): TagRuleCondition => ({
    field,
    logic: "and",
    operator,
    value
});

const page: TagRuleInput = {
    content: "歴史の本文。",
    title: "京都の歴史",
    url: "https://example.com/kyoto"
};

const matches = (condition: TagRuleCondition, input = page): boolean => evaluateTagRules([condition], input);

describe("evaluateTagRules", () => {
    it("matches text fields case-insensitively and treats missing content as empty", () => {
        const empty = {
            ...page,
            content: null
        } as const;

        expect(matches(cond("title", "京都"))).toBe(true);
        expect(matches(cond("title", "大阪", "notContains"))).toBe(true);
        expect(matches(cond("content", "歴史"))).toBe(true);
        expect(matches(cond("content", "歴史"), empty)).toBe(false);
        expect(matches(cond("content", "広告", "notContains"), empty)).toBe(true);
        expect(matches(cond("url", "EXAMPLE.COM/kyoto"))).toBe(true);
        expect(matches(cond("url", "kyoto", "notContains"))).toBe(false);
    });

    it.each([
        ["example.com", page.url, true],
        ["https://example.com", "http://example.com", true],
        ["example.com", "https://www.example.com/a", false],
        ["example.com", "https://badexample.com/a", false],
        ["example.com", "not a url", false],
        ["例え.jp", "https://xn--r8jz45g.jp/", true],
        ["例え.jp", "https://www.例え.jp/", false]
    ] as const)("matches host %s against %s", (host, url, expected) => {
        expect(matches(cond("host", host, "matches"), { ...page, url })).toBe(expected);
    });

    it("evaluates AND before OR without nesting", () => {
        const rules = [
            cond("title", "東京"),
            {
                ...cond("title", "京都", "notContains"),
                logic: "or"
            },
            {
                ...cond("host", "example.com", "matches"),
                logic: "and"
            }
        ] as const;

        expect(evaluateTagRules(rules, page)).toBe(false);
        expect(evaluateTagRules(rules, { ...page, title: "東京の歴史", url: "https://other.example/kyoto" })).toBe(
            true
        );
    });

    it("splits OR groups by the connector written before each condition", () => {
        const rules = [
            cond("title", "東京"),
            cond("title", "京都"),
            {
                ...cond("title", "大阪"),
                logic: "or"
            }
        ] as const;

        expect(evaluateTagRules(rules, page)).toBe(false);
        expect(evaluateTagRules(rules, { ...page, title: "大阪の歴史" })).toBe(true);
    });

    it("ignores the first connector and treats no conditions as no match", () => {
        expect(matches({ ...cond("title", "京都"), logic: "or" })).toBe(true);
        expect(evaluateTagRules([], page)).toBe(false);
    });
});

describe("isOperatorAllowed", () => {
    it("allows the matches operator only for the host field", () => {
        const cases: Array<[Field, Operator, boolean]> = [
            ["host", "matches", true],
            ["url", "matches", false],
            ["title", "matches", false],
            ["content", "matches", false],
            ["url", "contains", true],
            ["title", "notContains", true]
        ];

        for (const [field, operator, expected] of cases) {
            expect(isOperatorAllowed(field, operator), `${field} ${operator}`).toBe(expected);
        }
    });
});
