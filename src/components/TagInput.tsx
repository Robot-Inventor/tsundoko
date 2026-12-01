import {
    Combobox,
    ComboboxChip,
    ComboboxChips,
    ComboboxChipsInput,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxItem,
    ComboboxList,
    ComboboxValue,
    useComboboxAnchor
} from "./ui/combobox";
import { type ReactNode, useState } from "react";
import { maxTagLength, maxTagsPerBookmark, tagNameKey, trimTagName } from "../lib/tags";
import { tagChipStyle } from "../lib/tagColor";
import { useTagListContext } from "../hooks/useTagList";
import { useTranslation } from "react-i18next";

interface TagInputProps {
    disabled?: boolean;
    onChange: (tags: string[]) => void;
    value: string[];
}

const TagInput = ({ disabled = false, onChange, value }: TagInputProps): ReactNode => {
    const [input, setInput] = useState("");
    const [error, setError] = useState("");
    const anchor = useComboboxAnchor();
    const { tags } = useTagListContext();
    const { t: translate } = useTranslation();
    const typed = trimTagName(input);
    const suggestions = tags.map((tag) => tag.name);
    const colorByKey = new Map(tags.map((tag) => [tagNameKey(tag.name), tag.color]));

    const items =
        typed && !suggestions.some((name) => tagNameKey(name) === tagNameKey(typed))
            ? [...suggestions, typed]
            : suggestions;

    const changeTags = (next: string[]): void => {
        if (next.length > maxTagsPerBookmark) {
            setError(translate("errors.tag.tooMany"));

            return;
        }

        setError("");
        onChange(next);
    };

    return (
        <div className="space-y-1">
            <p className="text-sm font-medium">{translate("bookmark.tagsLabel")}</p>
            <Combobox
                autoHighlight
                disabled={disabled}
                inputValue={input}
                items={items}
                multiple
                onInputValueChange={setInput}
                onValueChange={changeTags}
                value={value}
            >
                <ComboboxChips ref={anchor}>
                    <ComboboxValue>
                        {(values: string[]) => (
                            <>
                                {values.map((tag) => {
                                    const color = colorByKey.get(tagNameKey(tag)) ?? null;

                                    return color ? (
                                        <ComboboxChip className="tag-color-chip" key={tag} style={tagChipStyle(color)}>
                                            {tag}
                                        </ComboboxChip>
                                    ) : (
                                        <ComboboxChip className="bg-primary text-primary-foreground" key={tag}>
                                            {tag}
                                        </ComboboxChip>
                                    );
                                })}
                                <ComboboxChipsInput
                                    aria-label={translate("bookmark.tagsLabel")}
                                    maxLength={maxTagLength}
                                    placeholder={translate("bookmark.tagsPlaceholder")}
                                />
                            </>
                        )}
                    </ComboboxValue>
                </ComboboxChips>
                <ComboboxContent anchor={anchor}>
                    <ComboboxEmpty>{translate("bookmark.tagsEmpty")}</ComboboxEmpty>
                    <ComboboxList>
                        {(item: string) => (
                            <ComboboxItem key={item} value={item}>
                                {item}
                            </ComboboxItem>
                        )}
                    </ComboboxList>
                </ComboboxContent>
            </Combobox>
            {error ? (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            ) : null}
        </div>
    );
};

export { TagInput };
