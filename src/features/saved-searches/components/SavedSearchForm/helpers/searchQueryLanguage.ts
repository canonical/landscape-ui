import { completeAnyWord } from "@codemirror/autocomplete";
import type { Completion, CompletionSource } from "@codemirror/autocomplete";
import { StreamLanguage } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import {
  ALERT_TYPES,
  BOOLEANS,
  DISTRIBUTION_UPGRADE_STATUSES,
  HARDWARE_ATTRIBUTES,
  HARDWARE_ROOT_KEYS,
  LICENSE_TYPES,
  LOGICAL_OPERATORS,
} from "../constants";
import type { ValidationConfig } from "./searchQueryValidation";

type LanguageConfig = Required<ValidationConfig>;

const enumOptions = (values: readonly string[], detail: string): Completion[] =>
  values.map((label) => ({ label, detail, type: "enum" }));

const placeholder = (label: string, detail: string): Completion[] => [
  { label, detail, type: "text" },
];

function valueOptions(
  segments: string[],
  config: LanguageConfig,
): Completion[] {
  const [key, profileType] = segments;
  const depth = segments.length - 1;
  if (key === "profile") {
    if (depth === 1) return enumOptions(config.profileTypes, "Profile Type");
    if (depth === 2)
      return placeholder("<profile_id>", `ID for ${profileType}`);
    if (depth === 3 && profileType === "usg")
      return enumOptions(config.usgStatuses, "Audit Result");
    if (depth === 3 && profileType === "wsl")
      return enumOptions(config.wslStatuses, "Compliance Status");
  }
  if (key === "annotation" && depth === 2)
    return placeholder("<string>", "Value substring match");
  if (depth !== 1) return [];
  if (key?.includes("."))
    return placeholder("<value>", "Hardware property value");
  switch (key) {
    case "annotation":
      return placeholder("<key>", "Annotation Key");
    case "alert":
      return enumOptions(ALERT_TYPES, "Alert Type");
    case "license-type":
      return enumOptions(LICENSE_TYPES, "License Type");
    case "needs":
      return enumOptions(["reboot", "license"], "Requirement");
    case "has":
      return enumOptions(["upgrade-profile"], "Feature");
    case "has-pro-management":
      return enumOptions(BOOLEANS, "Boolean");
    case "release-upgrade":
      return enumOptions(
        DISTRIBUTION_UPGRADE_STATUSES,
        "Release Upgrade Status",
      );
    default:
      return [];
  }
}

function hardwareRoot(key: string) {
  return HARDWARE_ROOT_KEYS.find((root) => root === key);
}

function searchCompletions(
  terms: readonly string[],
  config: LanguageConfig,
): CompletionSource {
  const rootOptions: Completion[] = [
    ...terms.map((label) => ({
      label,
      type: "keyword",
      detail: "Search term",
      apply: label + (hardwareRoot(label) ? "." : ":"),
    })),
    ...LOGICAL_OPERATORS.map((label) => ({
      label,
      type: "operator",
      detail: "Logical operator",
    })),
  ];
  return (context) => {
    const line = context.state.doc.lineAt(context.pos);
    const token =
      context.state.sliceDoc(line.from, context.pos).match(/\S+$/)?.[0] ?? "";
    const segments = token.split(":");
    const dot = /^([\w-]+)\.[\w-]*$/.exec(token);
    const root = dot?.[1] && hardwareRoot(dot[1]);
    let options = rootOptions;
    if (segments.length > 1) {
      options = valueOptions(segments, config);
    } else if (root) {
      options = HARDWARE_ATTRIBUTES[root].map((label) => ({
        label,
        type: "property",
        detail: `${root} attribute`,
        apply: `${label}:`,
      }));
    }
    // Like Monaco, fall back to words already in the query.
    if (!options.length) return completeAnyWord(context);
    // Replace the partial segment, not its parent (e.g. keep "profile:usg:1:").
    const suffix = /[\w-]*$/.exec(token)?.[0] ?? "";
    return { from: context.pos - suffix.length, options, validFor: /^[\w-]*$/ };
  };
}

export function createSearchLanguage(
  terms: readonly string[],
  config: LanguageConfig,
): Extension {
  const keys = [...new Set(terms.map((term) => term.trim()).filter(Boolean))];
  if (!keys.length) return [];
  const rootKey = new RegExp(
    `^(?:${keys.map((key) => key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=:)`,
  );
  const language = StreamLanguage.define({
    name: "instance-search-query",
    token(stream) {
      if (stream.eatSpace()) return null;
      if (stream.match(/^(AND|NOT)\b/)) return "keyword";
      if (stream.match(rootKey)) return "typeName";
      if (stream.match(/^\d+(?=:)/)) return "number";
      if (stream.match(/^[\w-]+(?=:)/)) return "typeName";
      if (stream.match(/^"[^"]*"/)) return "string";
      if (stream.match(/^\d+/)) return "number";
      if (stream.eat(":")) return "punctuation";
      if (!stream.eatWhile(/[\w-]/)) stream.next();
      return null;
    },
  });
  return [
    language,
    language.data.of({ autocomplete: searchCompletions(keys, config) }),
  ];
}

// Picking a key or hardware root ("cpu.", "alert:") reopens suggestions for the next segment.
export const activateOnSeparator = (option: Completion): boolean =>
  typeof option.apply === "string" && /[.:]$/.test(option.apply);
