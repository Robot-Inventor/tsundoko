// oxlint-disable roboin/object-newline -- 表形式のテストケースを1行に保つため。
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

const page: TagRuleInput = { content: "歴史の本文。", title: "京都の歴史", url: "https://example.com/kyoto" };

const matches = (condition: TagRuleCondition, input = page): boolean => evaluateTagRules([condition], input);

describe("evaluateTagRules", () => {
    it("matches each field with its operator", () => {
        const cases: Array<[string, TagRuleCondition, TagRuleInput, boolean]> = [
            ["title contains", cond("title", "京都"), page, true],
            ["title notContains", cond("title", "大阪", "notContains"), page, true],
            ["content contains", cond("content", "歴史"), page, true],
            ["content contains with null content", cond("content", "歴史"), { ...page, content: null }, false],
            [
                "content notContains with null content",
                cond("content", "広告", "notContains"),
                { ...page, content: null },
                true
            ],
            ["url contains", cond("url", "example.com/kyoto"), page, true],
            ["url contains is case-insensitive", cond("url", "EXAMPLE.COM"), page, true],
            ["url notContains", cond("url", "kyoto", "notContains"), page, false],
            ["host matches", cond("host", "example.com", "matches"), page, true],
            [
                "host matches ignores scheme and path",
                cond("host", "https://example.com", "matches"),
                { ...page, url: "http://example.com" },
                true
            ],
            [
                "host matches rejects subdomains",
                cond("host", "example.com", "matches"),
                { ...page, url: "https://www.example.com/a" },
                false
            ],
            [
                "host matches rejects other hosts",
                cond("host", "example.com", "matches"),
                { ...page, url: "https://badexample.com/a" },
                false
            ],
            [
                "host matches rejects invalid URLs",
                cond("host", "example.com", "matches"),
                { ...page, url: "not a url" },
                false
            ],
            [
                "host matches normalizes Unicode domains",
                cond("host", "例え.jp", "matches"),
                { ...page, url: "https://xn--r8jz45g.jp/" },
                true
            ],
            [
                "host matches rejects Unicode subdomains",
                cond("host", "例え.jp", "matches"),
                { ...page, url: "https://www.例え.jp/" },
                false
            ]
        ];

        for (const [label, condition, input, expected] of cases) {
            expect(matches(condition, input), label).toBe(expected);
        }
    });

    it("evaluates AND before OR without nesting", () => {
        const rules = [
            cond("title", "東京"),
            { ...cond("title", "京都", "notContains"), logic: "or" },
            { ...cond("host", "example.com", "matches"), logic: "and" }
        ] as const;

        // A OR (B AND C): 左から順に評価すると (A OR B) AND C になり結果が変わる。
        expect(evaluateTagRules(rules, page)).toBe(false);
        expect(evaluateTagRules(rules, { ...page, title: "東京の歴史", url: "https://other.example/kyoto" })).toBe(
            true
        );
    });

    it("splits OR groups by the connector written before each condition", () => {
        const rules = [
            cond("title", "東京"),
            cond("title", "京都"),
            { ...cond("title", "大阪"), logic: "or" }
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
