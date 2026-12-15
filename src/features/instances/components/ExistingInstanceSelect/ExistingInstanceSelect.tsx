import LoadingState from "@/components/layout/LoadingState";
import { DEBOUNCE_DELAY } from "@/constants";
import type { Instance } from "@/types/Instance";
import type { CustomSelectProps } from "@canonical/react-components";
import { CustomSelect } from "@canonical/react-components";
import type { FC } from "react";
import { useEffect, useRef } from "react";
import { useDebounceValue } from "usehooks-ts";
import { useGetInstances } from "../../api";
import { QUERY_LIMIT } from "./constants";
import { getOptions } from "./helpers";

interface ExistingInstanceSelectProps {
  readonly id: string;
  readonly label: string;
  readonly instance: Instance | null;
  readonly onChange: (instance: Instance) => void;
  /** Instances already chosen elsewhere; shown but not selectable. */
  readonly excludedIds: number[];
  readonly labelClassName?: string;
  readonly disabled?: boolean;
}

const ExistingInstanceSelect: FC<ExistingInstanceSelectProps> = ({
  id,
  label,
  instance,
  onChange,
  excludedIds,
  labelClassName,
  disabled = false,
}) => {
  const [search, setSearch] = useDebounceValue("", DEBOUNCE_DELAY);
  const selectRef: NonNullable<CustomSelectProps["selectRef"]> =
    useRef(undefined);

  const { instances, isGettingInstances, instancesError } = useGetInstances(
    // The backend 400s on an explicitly-empty `query` param, so omit it.
    { query: search || undefined, limit: QUERY_LIMIT, offset: 0 },
    { listenToUrlParams: false },
  );

  // ContextualMenu (react-components 4.17) passes usePortal a new onClose on
  // every render, so usePortal detaches and re-appends the dropdown's portal,
  // dropping focus to <body> whenever results arrive or the menu repositions.
  // Restores it; relies on CustomSelect's internal `select-search-${id}` id.
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const searchBox = document.getElementById(`select-search-${id}`);

      if (
        selectRef.current?.isOpen &&
        searchBox instanceof HTMLInputElement &&
        document.activeElement === document.body
      ) {
        const { selectionStart, selectionEnd } = searchBox;
        searchBox.focus();
        searchBox.setSelectionRange(selectionStart, selectionEnd);
      }
    });

    observer.observe(document.body, { childList: true });

    return () => {
      observer.disconnect();
    };
  }, [id]);

  // Keep the selection in the options even when the current search doesn't
  // return it, since CustomSelect labels its toggle from the options. It goes
  // last because CustomSelect highlights the first option, which Enter picks.
  const available =
    instance && !instances.some(({ id: itemId }) => itemId === instance.id)
      ? [...instances, instance]
      : instances;

  // Applied at once, so a reopened dropdown never lists the previous results.
  const resetSearch = () => {
    setSearch("");
    setSearch.flush();
  };

  const handleChange = (value: string) => {
    const selected = available.find(
      ({ id: itemId }) => String(itemId) === value,
    );

    // CustomSelect lets Enter pick a disabled option, so check exclusions here.
    if (selected && !excludedIds.includes(selected.id)) {
      onChange(selected);
    }

    resetSearch();
  };

  const getHeader = () => {
    if (isGettingInstances) {
      return <LoadingState />;
    }

    // Shown in the dropdown rather than thrown, so a rejected search query
    // doesn't take down the surrounding form.
    if (instancesError) {
      return (
        <p className="p-form-validation__message u-no-margin--bottom u-sv1">
          Couldn&apos;t load instances. Try a different search.
        </p>
      );
    }

    if (!instances.length) {
      return (
        <p className="p-form-help-text u-no-margin--bottom u-sv1">
          {search
            ? `No instances found by "${search}"`
            : "No instances available"}
        </p>
      );
    }

    return null;
  };

  return (
    <div
      onClickCapture={() => {
        // The dropdown remounts with an empty search box on every open, so
        // drop a stale query left behind by closing without selecting.
        if (!selectRef.current?.isOpen) {
          resetSearch();
        }
      }}
    >
      <CustomSelect
        id={id}
        name={id}
        label={label}
        labelClassName={labelClassName}
        disabled={disabled}
        wrapperClassName="u-no-margin--bottom"
        dropdownClassName="custom-select-dropdown--fit"
        value={instance ? String(instance.id) : ""}
        options={getOptions({ instances: available, excludedIds })}
        onChange={handleChange}
        onSearch={setSearch}
        searchable="async"
        searchPlaceholder="Search instances"
        defaultToggleLabel="Select existing instance"
        header={getHeader()}
        selectRef={selectRef}
      />
    </div>
  );
};

export default ExistingInstanceSelect;
