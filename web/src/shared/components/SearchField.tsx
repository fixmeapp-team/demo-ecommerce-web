import { useState } from "react";
import { ActionButton } from "./ActionButton";
import { TextField } from "./FormField";

type SearchFieldProps = {
  label: string;
  buttonLabel: string;
  searchText: string;
  maxLength: number;
  onSearch: (newText: string) => void;
};

/** Searches with Enter or the button. Give it the text as `key`, so that Back also changes the field. */
export function SearchField({ label, buttonLabel, searchText, maxLength, onSearch }: SearchFieldProps) {
  const [typedText, setTypedText] = useState(searchText);
  return (
    <form
      className="flex items-end gap-2"
      role="search"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        onSearch(typedText.trim());
      }}
    >
      <TextField
        className="w-56"
        label={label}
        maxLength={maxLength}
        type="search"
        value={typedText}
        onChange={(changeEvent) => setTypedText(changeEvent.target.value)}
      />
      <ActionButton look="secondary" type="submit">
        {buttonLabel}
      </ActionButton>
    </form>
  );
}
