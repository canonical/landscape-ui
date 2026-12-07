import { useTheme } from "@/context/theme";
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completeAnyWord,
  completionKeymap,
} from "@codemirror/autocomplete";
import type { Completion } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  isolateHistory,
} from "@codemirror/commands";
import { yaml } from "@codemirror/lang-yaml";
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  StreamLanguage,
} from "@codemirror/language";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { searchKeymap } from "@codemirror/search";
import type { Extension } from "@codemirror/state";
import { Annotation, Compartment, EditorState, Prec } from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  EditorView,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import classNames from "classnames";
import type { FC, ReactNode } from "react";
import { useEffectEvent, useId, useLayoutEffect, useRef } from "react";
import classes from "./CodeEditor.module.scss";
import {
  darkTheme,
  lightTheme,
  yamlScalarHighlighting,
} from "./codeEditorTheme";

interface CodeEditorProps {
  readonly label: string;
  readonly value: string | undefined;
  readonly className?: string;
  readonly error?: string | false;
  readonly warning?: string | false;
  readonly labelClassName?: string;
  readonly onChange?: (value: string | undefined) => void;
  readonly onBlur?: () => void;
  readonly required?: boolean;
  readonly language?: "shell" | "yaml" | Extension;
  readonly defaultValue?: string;
  readonly headerContent?: ReactNode;
  readonly readOnly?: boolean;
  readonly wrapLines?: boolean;
  readonly showGutter?: boolean;
  readonly activateOnCompletion?: (completion: Completion) => boolean;
}

const KEYBOARD_HINT =
  "To move focus out of the editor, press Escape, then Tab. If a menu is open or text is selected, press Escape again to close them before pressing Tab.";

const languages = {
  // The shell mode tags the shebang as `meta`, the same tag as YAML's `---`.
  // A separate tag lets the theme color only the shebang, as Monaco did.
  shell: StreamLanguage.define({
    ...shell,
    tokenTable: { meta: tags.processingInstruction },
  }),
  yaml: [yaml(), yamlScalarHighlighting],
};
const wordCompletion = EditorState.languageData.of(() => [
  { autocomplete: completeAnyWord },
]);
const configuration = new Compartment();
const externalChange = Annotation.define<boolean>();
const baseExtensions = [
  history(),
  indentOnInput(),
  bracketMatching(),
  closeBrackets(),
  Prec.highest(
    keymap.of(completionKeymap.filter(({ key }) => key !== "Enter")),
  ),
  keymap.of([
    { key: "Tab", run: acceptCompletion },
    indentWithTab,
    ...closeBracketsKeymap,
    ...defaultKeymap,
    ...historyKeymap,
    ...searchKeymap,
    ...foldKeymap,
  ]),
  EditorView.theme({
    "&": { height: "100%" },
    ".cm-scroller": { overflow: "auto" },
    ".cm-content": { paddingBlock: "8px" },
  }),
];
// The drawn cursor ignores read-only state, so previews keep the native selection.
const multipleCursors = [
  EditorState.allowMultipleSelections.of(true),
  drawSelection(),
  rectangularSelection(),
  crosshairCursor(),
];

const CodeEditorInner: FC<CodeEditorProps> = ({
  label,
  onChange,
  value,
  className,
  error = false,
  labelClassName,
  required = false,
  language = "shell",
  defaultValue,
  headerContent,
  readOnly = false,
  wrapLines = false,
  showGutter = true,
  activateOnCompletion,
  onBlur,
  warning,
}) => {
  const { isDarkMode } = useTheme();

  const id = useId();
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>(null);
  const initialDoc = useRef(value || defaultValue || "");
  const lastValue = useRef(value);
  const notifyChange = useEffectEvent((text: string) => onChange?.(text));

  useLayoutEffect(() => {
    if (!host.current) return;
    const view = new EditorView({
      parent: host.current,
      doc: initialDoc.current,
      extensions: [
        baseExtensions,
        configuration.of([]),
        EditorView.updateListener.of(({ docChanged, transactions, state }) => {
          if (
            docChanged &&
            !transactions.some((tr) => tr.annotation(externalChange))
          ) {
            notifyChange(state.doc.toString());
          }
        }),
      ],
    });
    editor.current = view;
    return () => {
      initialDoc.current = view.state.doc.toString();
      view.destroy();
      editor.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const describedBy = [
      error && `${id}-error`,
      warning && `${id}-warning`,
      !readOnly && `${id}-hint`,
    ]
      .filter(Boolean)
      .join(" ");
    editor.current?.dispatch({
      effects: configuration.reconfigure([
        typeof language === "string"
          ? [languages[language], wordCompletion]
          : language,
        autocompletion({ defaultKeymap: false, activateOnCompletion }),
        showGutter
          ? [lineNumbers(), foldGutter(), highlightActiveLineGutter()]
          : [],
        wrapLines ? EditorView.lineWrapping : [],
        isDarkMode ? darkTheme : lightTheme,
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        readOnly ? [] : multipleCursors,
        EditorView.contentAttributes.of({
          "aria-labelledby": id,
          "aria-required": String(required),
          "aria-invalid": String(Boolean(error)),
          ...(describedBy ? { "aria-describedby": describedBy } : {}),
          ...(readOnly ? { tabindex: "0" } : {}),
        }),
      ]),
    });
  }, [
    language,
    activateOnCompletion,
    showGutter,
    wrapLines,
    isDarkMode,
    readOnly,
    id,
    required,
    error,
    warning,
  ]);

  useLayoutEffect(() => {
    // defaultValue seeds the document only on mount; an external clear stays empty.
    if (value === lastValue.current) return;
    lastValue.current = value;
    const view = editor.current;
    if (!view || value === undefined) return;
    const text = view.state.toText(value);
    if (!view.state.doc.eq(text)) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text },
        annotations: [externalChange.of(true), isolateHistory.of("full")],
      });
    }
  }, [value]);

  return (
    <div
      className={classNames(
        "p-form__group p-form-validation",
        { "is-error": error, "is-caution": warning },
        classes.container,
      )}
    >
      <div className={classes.header}>
        <label
          className={classNames(
            "p-form__label",
            { "is-required": required },
            labelClassName,
          )}
          id={id}
          onClick={() => editor.current?.focus()}
        >
          {label}
        </label>

        {headerContent}
      </div>

      {!readOnly && (
        <p className="p-form-help-text" id={`${id}-hint`}>
          {KEYBOARD_HINT}
        </p>
      )}

      <div
        className={classNames("p-form__control u-clearfix", classes.container)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            onBlur?.();
          }
        }}
      >
        <div
          ref={host}
          className={classNames(
            classes.highlighter,
            { [classes.error]: error, [classes.warning]: warning },
            className,
          )}
        />

        {error && (
          <p className="p-form-validation__message" id={`${id}-error`}>
            <strong>Error: </strong>
            <span>{error}</span>
          </p>
        )}

        {warning && (
          <p className="p-form-validation__message" id={`${id}-warning`}>
            <strong>Warning: </strong>
            <span>{warning}</span>
          </p>
        )}
      </div>
    </div>
  );
};

export default CodeEditorInner;
