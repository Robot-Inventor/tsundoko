import type { CSSProperties } from "react";

const hexChannelPattern = /^#(?<red>[0-9a-f]{2})(?<green>[0-9a-f]{2})(?<blue>[0-9a-f]{2})$/iu;
const contrastThreshold = 4.5;
const whiteLuminance = 1;
const darkSurfaceLuminance = 0.0194;
const channelMaximum = 255;
const whiteChannel = 1;
const blackChannel = 0;
const hexRadix = 16;
const hexDigitsPerChannel = 2;
const searchIterations = 20;

const srgbDecodeThreshold = 0.04045;
const srgbEncodeThreshold = 0.0031308;
const srgbOffset = 0.055;
const srgbScale = 1.055;
const srgbLowScale = 12.92;
const srgbGamma = 2.4;
const inverseSrgbGamma = whiteChannel / srgbGamma;
const contrastOffset = 0.05;
const midpointDivisor = 2;
const iterationStep = 1;
const roundingMargin = 0.05;

const luminanceWeights = {
    blue: 0.0722,
    green: 0.7152,
    red: 0.2126
} as const;

const contrastSplitLuminance = 0.17913;
const blackText = "#000000";
const whiteText = "#ffffff";

const tagColorPresets = [
    "#e5484d",
    "#f76b15",
    "#ffb224",
    "#30a46c",
    "#12a594",
    "#0091ff",
    "#8e4ec6",
    "#e93d82"
] as const;

type LinearColor = readonly [number, number, number];

const isTagColor = (value: string): boolean => hexChannelPattern.test(value);

const linearize = (channel: number): number => {
    const value = channel / channelMaximum;

    return value <= srgbDecodeThreshold ? value / srgbLowScale : ((value + srgbOffset) / srgbScale) ** srgbGamma;
};

const encode = (linear: number): number => {
    const value =
        linear <= srgbEncodeThreshold ? linear * srgbLowScale : srgbScale * linear ** inverseSrgbGamma - srgbOffset;

    return Math.round(Math.min(whiteChannel, Math.max(blackChannel, value)) * channelMaximum);
};

const parseHexColor = (hex: string): LinearColor | null => {
    const groups = hexChannelPattern.exec(hex)?.groups;

    if (!groups) {
        return null;
    }

    return [
        linearize(Number.parseInt(groups["red"] ?? "", hexRadix)),
        linearize(Number.parseInt(groups["green"] ?? "", hexRadix)),
        linearize(Number.parseInt(groups["blue"] ?? "", hexRadix))
    ];
};

const relativeLuminance = ([red, green, blue]: LinearColor): number =>
    luminanceWeights.red * red + luminanceWeights.green * green + luminanceWeights.blue * blue;

const contrastRatio = (one: number, other: number): number =>
    (Math.max(one, other) + contrastOffset) / (Math.min(one, other) + contrastOffset);

const toHex = (color: LinearColor): string =>
    `#${color.map((channel) => encode(channel).toString(hexRadix).padStart(hexDigitsPerChannel, "0")).join("")}`;

const blendToward = (color: LinearColor, target: number, amount: number): LinearColor => [
    color[0] + (target - color[0]) * amount,
    color[1] + (target - color[1]) * amount,
    color[2] + (target - color[2]) * amount
];

const readableOn = (color: LinearColor, surfaceLuminance: number, target: number): string => {
    if (contrastRatio(relativeLuminance(color), surfaceLuminance) >= contrastThreshold) {
        return toHex(color);
    }

    let failing = blackChannel;
    let passing = whiteChannel;

    for (let iteration = 0; iteration < searchIterations; iteration += iterationStep) {
        const amount = (failing + passing) / midpointDivisor;
        const candidate = blendToward(color, target, amount);

        if (contrastRatio(relativeLuminance(candidate), surfaceLuminance) >= contrastThreshold) {
            passing = amount;
        } else {
            failing = amount;
        }
    }

    return toHex(blendToward(color, target, Math.min(whiteChannel, passing + roundingMargin)));
};

const readableTagColor = (color: string | null): string | undefined => {
    const parsed = color ? parseHexColor(color) : null;

    if (!parsed) {
        return;
    }

    return `light-dark(${readableOn(parsed, whiteLuminance, blackChannel)}, ${readableOn(parsed, darkSurfaceLuminance, whiteChannel)})`;
};

const tagChipTextColor = (color: string): string => {
    const parsed = parseHexColor(color);

    return parsed && relativeLuminance(parsed) > contrastSplitLuminance ? blackText : whiteText;
};

interface TagChipStyle extends CSSProperties {
    "--tag-color": string;
    "--tag-text-color": string;
}

const tagChipStyle = (color: string): TagChipStyle => ({
    "--tag-color": color,
    "--tag-text-color": tagChipTextColor(color)
});

const maxTagLength = 30;
const maxTagsPerBookmark = 10;

interface TagSummary {
    color: string | null;
    count: number;
    id: string;
    name: string;
}

const trimTagName = (value: string): string => value.trim();

const isValidTagColor = (color: string | null): boolean => color === null || isTagColor(color);

const tagNameKey = (value: string): string => trimTagName(value).toLowerCase();

const normalizeTagNames = (values: readonly string[]): string[] | null => {
    const names = new Map<string, string>();

    for (const value of values) {
        const name = trimTagName(value);
        if (!name || name.length > maxTagLength) return null;

        const key = tagNameKey(name);
        if (!names.has(key)) {
            names.set(key, name);
        }
    }

    return names.size > maxTagsPerBookmark ? null : [...names.values()];
};

const maxTagRuleValueLength = 1000;
const maxTagRulesPerTag = 20;

const tagRuleFields = ["url", "host", "title", "content"] as const;
const tagRuleLogics = ["and", "or"] as const;
const tagRuleOperators = ["contains", "matches", "notContains"] as const;

type TagRuleField = (typeof tagRuleFields)[number];
type TagRuleLogic = (typeof tagRuleLogics)[number];
type TagRuleOperator = (typeof tagRuleOperators)[number];

interface TagRuleCondition {
    field: TagRuleField;
    logic: TagRuleLogic;
    operator: TagRuleOperator;
    value: string;
}

interface TagRuleInput {
    content: string | null;
    title: string;
    url: string;
}

const textOperators = ["contains", "notContains"] as const;
const operatorsByField = {
    content: textOperators,
    host: ["matches"],
    title: textOperators,
    url: textOperators
} as const satisfies Record<TagRuleField, readonly TagRuleOperator[]>;

const isOperatorAllowed = (field: TagRuleField, operator: TagRuleOperator): boolean =>
    operatorsByField[field].some((candidate) => candidate === operator);

const hostnameOf = (url: string): string | null => URL.parse(url)?.hostname.toLowerCase() ?? null;

const domainFromRuleValue = (value: string): string | null =>
    hostnameOf(`https://${value.trim().replace(/^https?:\/\//iu, "")}`);

const containsText = (text: string | null, value: string): boolean =>
    (text ?? "").toLowerCase().includes(value.toLowerCase());

const matchesCondition = (condition: TagRuleCondition, input: TagRuleInput): boolean => {
    if (condition.field === "host") {
        const hostname = hostnameOf(input.url);

        return (
            condition.operator === "matches" && hostname !== null && hostname === domainFromRuleValue(condition.value)
        );
    }

    const contains = containsText(input[condition.field], condition.value);

    return condition.operator === "notContains" ? !contains : contains;
};

const evaluateTagRules = (conditions: readonly TagRuleCondition[], input: TagRuleInput): boolean => {
    let groupMatches = false;

    for (const [index, condition] of conditions.entries()) {
        if (!index || condition.logic === "or") {
            if (groupMatches) return true;

            groupMatches = true;
        }

        groupMatches &&= matchesCondition(condition, input);
    }

    return groupMatches;
};

export {
    evaluateTagRules,
    isOperatorAllowed,
    isTagColor,
    isValidTagColor,
    maxTagLength,
    maxTagRulesPerTag,
    maxTagRuleValueLength,
    maxTagsPerBookmark,
    normalizeTagNames,
    operatorsByField,
    readableTagColor,
    tagChipStyle,
    tagColorPresets,
    tagNameKey,
    type TagRuleCondition,
    tagRuleFields,
    type TagRuleInput,
    tagRuleLogics,
    tagRuleOperators,
    type TagSummary,
    trimTagName
};
