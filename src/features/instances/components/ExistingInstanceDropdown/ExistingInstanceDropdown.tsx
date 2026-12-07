import BoldSubstring from "@/components/form/BoldSubstring";
import LoadingState from "@/components/layout/LoadingState";
import { DEBOUNCE_DELAY } from "@/constants";
import type { Instance } from "@/types/Instance";
import { SearchBox } from "@canonical/react-components";
import classNames from "classnames";
import Downshift from "downshift";
import type { FC, ReactNode } from "react";
import { useRef, useState } from "react";
import { useBoolean, useDebounceValue } from "usehooks-ts";
import { useGetInstances } from "../../api";
import classes from "./ExistingInstanceDropdown.module.scss";
import { QUERY_LIMIT } from "./constants";

interface ExistingInstanceDropdownProps {
  readonly id: string;
  readonly label: string;
  readonly instance: Instance | null;
  readonly onChange: (instance: Instance | null) => void;
  readonly excludedIds: number[];
  readonly help?: ReactNode;
}

const ExistingInstanceDropdown: FC<ExistingInstanceDropdownProps> = ({
  id,
  label,
  instance,
  onChange,
  excludedIds,
  help,
}) => {
  const {
    value: isOpen,
    setTrue: openDropdown,
    setFalse: closeDropdown,
  } = useBoolean(false);
  const [inputValue, setInputValue] = useState("");
  const [search, setSearch] = useDebounceValue("", DEBOUNCE_DELAY);
  const inputRef = useRef<HTMLInputElement>(null);

  const { instances, isGettingInstances, instancesError } = useGetInstances(
    // The backend 400s on an explicitly-empty `query` param, so omit it.
    { query: search || undefined, limit: QUERY_LIMIT, offset: 0 },
    { listenToUrlParams: false },
    { enabled: isOpen },
  );

  if (instancesError) {
    throw instancesError;
  }

  const suggestions = instances.filter(
    (item) => item.id !== instance?.id && !excludedIds.includes(item.id),
  );

  const handleSearchBoxChange = (value: string) => {
    if (instance) {
      // Editing the text replaces the selection with a new search.
      onChange(null);
    }
    setInputValue(value);
    if (value) {
      setSearch(value);
    } else {
      setSearch.cancel();
      setSearch("");
    }
    openDropdown();
  };

  const handleClearSearch = () => {
    if (instance) {
      onChange(null);
    }
    setInputValue("");
    setSearch.cancel();
    setSearch("");
    openDropdown();
  };

  const handleSelectItem = (item: Instance | null) => {
    if (!item) {
      return;
    }
    onChange(item);
    setInputValue(item.title);
    setSearch.cancel();
    setSearch("");
    closeDropdown();
    inputRef.current?.blur();
  };

  const getNoResultsText = () => {
    if (!isOpen || isGettingInstances || suggestions.length > 0) {
      return null;
    }
    return search
      ? `No instances found by "${search}"`
      : "No instances available";
  };

  const noResultsText = getNoResultsText();

  return (
    <div className={classes.container}>
      <Downshift
        onSelect={handleSelectItem}
        itemToString={(item) => (item ? item.title : "")}
        isOpen={isOpen}
        onOuterClick={closeDropdown}
        inputId={id}
        labelId={`${id}-label`}
      >
        {({
          getInputProps,
          getItemProps,
          getLabelProps,
          getMenuProps,
          highlightedIndex,
        }) => (
          <div className="p-autocomplete">
            <label className="p-form__label" {...getLabelProps()}>
              {label}
            </label>
            <SearchBox
              {...getInputProps()}
              placeholder="Search for an existing instance"
              className="u-no-margin--bottom"
              shouldRefocusAfterReset
              externallyControlled
              autocomplete="off"
              value={inputValue}
              ref={inputRef}
              onChange={handleSearchBoxChange}
              onClear={handleClearSearch}
              onBlur={closeDropdown}
              onFocus={() => {
                openDropdown();
                if (instance) {
                  // Pre-select the text so typing replaces it.
                  inputRef.current?.select();
                }
              }}
            />
            {noResultsText && (
              <span className="p-form-help-text">{noResultsText}</span>
            )}
            {help && <div className={classes.help}>{help}</div>}
            {isOpen && (suggestions.length > 0 || isGettingInstances) ? (
              <ul
                className={classNames(
                  "p-list p-card--highlighted u-no-padding u-no-margin--bottom p-autocomplete__suggestions",
                  classes.suggestionsContainer,
                )}
                {...getMenuProps()}
              >
                {isGettingInstances ? (
                  <LoadingState />
                ) : (
                  suggestions.map((item, index) => (
                    <li
                      className={classNames("p-list__item", classes.pointer, {
                        [classes.highlighted]: highlightedIndex === index,
                      })}
                      key={item.id}
                      {...getItemProps({ item, index })}
                    >
                      <div className="u-truncate">
                        <BoldSubstring text={item.title} substring={search} />
                        {item.hostname && item.hostname !== item.title && (
                          <span className="u-text--muted">
                            {" "}
                            ({item.hostname})
                          </span>
                        )}
                      </div>
                    </li>
                  ))
                )}
              </ul>
            ) : null}
          </div>
        )}
      </Downshift>
    </div>
  );
};

export default ExistingInstanceDropdown;
