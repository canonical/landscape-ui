import type { Instance } from "@/types/Instance";
import type { CustomSelectOption } from "@canonical/react-components";

interface GetOptionsParams {
  instances: Instance[];
  excludedIds: number[];
}

export const getOptions = ({
  instances,
  excludedIds,
}: GetOptionsParams): CustomSelectOption[] =>
  instances.map((instance) => {
    const isExcluded = excludedIds.includes(instance.id);
    const showHostname =
      !!instance.hostname && instance.hostname !== instance.title;

    return {
      value: String(instance.id),
      text: instance.title,
      disabled: isExcluded,
      label: (
        <>
          {instance.title}
          {/* Spaces sit outside the spans so accessible names keep them. */}
          {showHostname && (
            <>
              {" "}
              <span className="u-text--muted">({instance.hostname})</span>
            </>
          )}
          {isExcluded && (
            <>
              {" "}
              <span className="u-text--muted">– already selected</span>
            </>
          )}
        </>
      ),
    };
  });
