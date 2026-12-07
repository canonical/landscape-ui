import type { ComponentProps } from "react";
import type CodeEditor from "../components/form/CodeEditor";

export default function CodeEditorMock({
  label,
  value,
  onChange,
  onBlur,
  error,
  warning,
  headerContent,
  readOnly,
}: ComponentProps<typeof CodeEditor>) {
  return (
    <div>
      <label>
        {label}
        <textarea
          value={value ?? ""}
          onChange={(e) => onChange?.(e.target.value)}
          onBlur={onBlur}
          readOnly={readOnly}
        />
      </label>
      {headerContent}
      {error && <span>{error}</span>}
      {warning && <span>{warning}</span>}
    </div>
  );
}
