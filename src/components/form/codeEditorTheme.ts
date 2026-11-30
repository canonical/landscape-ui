import { yamlLanguage } from "@codemirror/lang-yaml";
import {
  HighlightStyle,
  syntaxHighlighting,
  syntaxTree,
} from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { Prec, RangeSetBuilder } from "@codemirror/state";
import type { DecorationSet, ViewUpdate } from "@codemirror/view";
import { Decoration, EditorView, ViewPlugin } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

// Colors from Monaco's built-in "vs" and "vs-dark" themes.
const palettes = {
  light: {
    background: "#fffffe",
    foreground: "#000000",
    lineNumber: "#237893",
    activeLineNumber: "#0b216f",
    cursor: "#000000",
    selection: "#add6ff",
    bracketBorder: "#b9b9b9",
    currentMatch: "#a8ac94",
    widget: "#f3f3f3",
    widgetBorder: "#00000033",
    activeSuggestion: "#0060c0",
    matchedText: "#0066bf",
    activeMatchedText: "#bbe7ff",
    comment: "#008000",
    keyword: "#0000ff",
    string: "#a31515",
    yamlString: "#0451a5",
    number: "#098658",
    hexNumber: "#3030c0",
    type: "#008080",
    variable: "#001188",
    attribute: "#ff0000",
    metatag: "#e00000",
    tag: "#800000",
    invalid: "#cd3131",
  },
  dark: {
    background: "#1e1e1e",
    foreground: "#d4d4d4",
    lineNumber: "#858585",
    activeLineNumber: "#c6c6c6",
    cursor: "#aeafad",
    selection: "#264f78",
    bracketBorder: "#888888",
    currentMatch: "#515c6a",
    widget: "#252526",
    widgetBorder: "#d4d4d433",
    activeSuggestion: "#04395e",
    matchedText: "#2aaaff",
    activeMatchedText: "#2aaaff",
    comment: "#608b4e",
    keyword: "#569cd6",
    string: "#ce9178",
    yamlString: "#ce9178",
    number: "#b5cea8",
    hexNumber: "#5bb498",
    type: "#3dc9b0",
    variable: "#74b0df",
    attribute: "#9cdcfe",
    metatag: "#dd6a6f",
    tag: "#569cd6",
    invalid: "#f44747",
  },
};

type Palette = (typeof palettes)["light"];

// Highlighters apply the union of their classes, so YAML overrides use
// class names that the theme styles with a more specific selector.
const yamlHighlighting = syntaxHighlighting(
  HighlightStyle.define(
    [
      { tag: [t.string, t.content], class: "cm-yamlString" },
      { tag: t.typeName, class: "cm-yamlTag" },
    ],
    { scope: yamlLanguage },
  ),
);

const createTheme = (palette: Palette, dark: boolean): Extension => [
  EditorView.theme(
    {
      "&": { backgroundColor: palette.background, color: palette.foreground },
      ".cm-content": { caretColor: palette.cursor },
      ".cm-cursor, .cm-dropCursor": { borderLeftColor: palette.cursor },
      "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
        { backgroundColor: palette.selection },
      ".cm-gutters": {
        backgroundColor: palette.background,
        color: palette.lineNumber,
        border: "none",
      },
      ".cm-activeLineGutter": { backgroundColor: "transparent" },
      ".cm-lineNumbers .cm-activeLineGutter": {
        color: palette.activeLineNumber,
      },
      "&.cm-focused .cm-matchingBracket": {
        backgroundColor: "#0064001a",
        outline: `1px solid ${palette.bracketBorder}`,
      },
      ".cm-searchMatch": { backgroundColor: "#ea5c0055" },
      ".cm-searchMatch.cm-searchMatch-selected": {
        backgroundColor: palette.currentMatch,
      },
      ".cm-foldPlaceholder": {
        backgroundColor: "transparent",
        border: "none",
        color: palette.lineNumber,
      },
      ".cm-panels": {
        backgroundColor: palette.widget,
        color: palette.foreground,
      },
      ".cm-panels.cm-panels-top": {
        borderBottom: `1px solid ${palette.widgetBorder}`,
      },
      ".cm-panels.cm-panels-bottom": {
        borderTop: `1px solid ${palette.widgetBorder}`,
      },
      ".cm-tooltip": {
        backgroundColor: palette.widget,
        color: palette.foreground,
        border: `1px solid ${palette.widgetBorder}`,
      },
      ".cm-tooltip-autocomplete ul li[aria-selected]": {
        backgroundColor: palette.activeSuggestion,
        color: "#ffffff",
      },
      ".cm-completionMatchedText": {
        color: palette.matchedText,
        fontWeight: "bold",
        textDecoration: "none",
      },
      ".cm-tooltip-autocomplete ul li[aria-selected] .cm-completionMatchedText":
        { color: palette.activeMatchedText },
      ".cm-completionIcon-operator": { "&:after": { content: "'±'" } },
      ".cm-yamlString": { color: palette.yamlString },
      ".cm-yamlTag": { color: palette.tag },
      ".cm-yamlKeyword": { color: palette.keyword },
      ".cm-yamlNumber": { color: palette.number },
      ".cm-yamlHexNumber": { color: palette.hexNumber },
    },
    { dark },
  ),
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: t.comment, color: palette.comment },
      { tag: t.keyword, color: palette.keyword },
      { tag: t.string, color: palette.string },
      { tag: t.number, color: palette.number },
      {
        tag: [t.typeName, t.propertyName, t.standard(t.variableName)],
        color: palette.type,
      },
      { tag: t.variableName, color: palette.variable },
      { tag: t.attributeName, color: palette.attribute },
      { tag: t.processingInstruction, color: palette.metatag },
      { tag: t.invalid, color: palette.invalid },
    ]),
  ),
  yamlHighlighting,
];

export const lightTheme = createTheme(palettes.light, false);
export const darkTheme = createTheme(palettes.dark, true);

// lang-yaml tags every plain scalar as content, so values are classified
// with Monaco's YAML rules. Map keys keep the key color.
const scalarMarks = [
  {
    pattern: /^(?:true|True|TRUE|false|False|FALSE|null|Null|NULL|~)$/,
    mark: Decoration.mark({ class: "cm-yamlKeyword" }),
  },
  {
    pattern: /^0x[0-9a-fA-F]+$/,
    mark: Decoration.mark({ class: "cm-yamlHexNumber" }),
  },
  {
    pattern:
      /^(?:[+-]?\d+(?:\.\d+)?(?:e[-+][1-9]\d*)?|0o[0-7]+|[+-]?\.(?:inf|Inf|INF)|\.(?:nan|Nan|NAN)|\d{4}-\d\d-\d\d(?:[Tt ]\d\d:\d\d:\d\d(?:\.\d+)?(?: ?[+-]\d\d?(?::\d\d)?|Z)?)?)$/,
    mark: Decoration.mark({ class: "cm-yamlNumber" }),
  },
];

const markScalars = ({ state, viewport }: EditorView): DecorationSet => {
  const builder = new RangeSetBuilder<Decoration>();
  syntaxTree(state).iterate({
    from: viewport.from,
    to: viewport.to,
    enter: (node) => {
      if (node.name === "Literal") {
        const text = state.sliceDoc(node.from, node.to);
        const match = scalarMarks.find(({ pattern }) => pattern.test(text));
        if (match) builder.add(node.from, node.to, match.mark);
      }
      return node.name !== "Key";
    },
  });
  return builder.finish();
};

// Higher-precedence marks render inside lower ones, so these spans sit
// within the syntax highlighter's YAML string spans and set the color.
export const yamlScalarHighlighting = Prec.highest(
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = markScalars(view);
      }

      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          syntaxTree(update.startState) !== syntaxTree(update.state)
        ) {
          this.decorations = markScalars(update.view);
        }
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
);
