import {
  acceptCompletion,
  autocompletion,
  CompletionContext,
  completionStatus,
  currentCompletions,
  startCompletion,
} from "@codemirror/autocomplete";
import type { Completion, CompletionSource } from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import {
  ALERT_TYPES,
  BOOLEANS,
  DISTRIBUTION_UPGRADE_STATUSES,
  HARDWARE_ATTRIBUTES,
  HARDWARE_ROOT_KEYS,
  LICENSE_TYPES,
  LOGICAL_OPERATORS,
} from "../constants";
import {
  activateOnSeparator,
  createSearchLanguage,
} from "./searchQueryLanguage";

const config = {
  profileTypes: ["usg", "wsl", "script"],
  usgStatuses: ["pass", "fail"],
  wslStatuses: ["compliant", "noncompliant"],
};
const language = createSearchLanguage(
  [" hostname ", "hostname", "cpu", "tag"],
  config,
);

async function complete(doc: string, extension = language) {
  const state = EditorState.create({ doc, extensions: extension });
  const pos = state.doc.length;
  const [source] = state.languageDataAt<CompletionSource>("autocomplete", pos);
  if (!source) throw new Error("Missing search completion source");
  const result = await source(new CompletionContext(state, pos, false));
  return result ?? { from: pos, options: [] };
}

function tokens(doc: string, extension: Extension = language) {
  const state = EditorState.create({ doc, extensions: extension });
  const result: [string, string][] = [];
  syntaxTree(state).iterate({
    enter: (node) => {
      if (!node.type.isTop) {
        result.push([node.name, state.sliceDoc(node.from, node.to)]);
      }
    },
  });
  return result;
}

const enums = (labels: readonly string[], detail: string): Completion[] =>
  labels.map((label) => ({ label, detail, type: "enum" }));

const text = (label: string, detail: string): Completion[] => [
  { label, detail, type: "text" },
];

describe("saved-search language", () => {
  it("highlights keys, operators, numbers and quoted text", () => {
    expect(
      tokens('id:7 AND profile:usg:1:pass NOT hostname:"my host"'),
    ).toEqual([
      ["typeName", "id"],
      ["punctuation", ":"],
      ["number", "7"],
      ["keyword", "AND"],
      ["typeName", "profile"],
      ["punctuation", ":"],
      ["typeName", "usg"],
      ["punctuation", ":"],
      ["number", "1"],
      ["punctuation", ":"],
      ["keyword", "NOT"],
      ["typeName", "hostname"],
      ["punctuation", ":"],
      ["string", '"my host"'],
    ]);
  });

  it("only highlights keys before a colon and whole uppercase operators", () => {
    expect(tokens('hostname hostnames ANDROID NOTE and "unclosed')).toEqual([]);
  });

  it("matches help terms literally", () => {
    expect(
      tokens(
        "cpu.vendor:x cpu!vendor:y",
        createSearchLanguage(["cpu.vendor"], config),
      ),
    ).toEqual([
      ["typeName", "cpu.vendor"],
      ["punctuation", ":"],
      ["typeName", "vendor"],
      ["punctuation", ":"],
    ]);
  });

  it.each([[[]], [["", "  "]]])(
    "does not install a provider until help terms are available (%j)",
    (terms) => {
      const state = EditorState.create({
        extensions: createSearchLanguage(terms, config),
      });
      expect(state.languageDataAt("autocomplete", 0)).toEqual([]);
    },
  );

  it("offers deduplicated keys and operators after whitespace and supplies the right separator", async () => {
    const { options, from } = await complete("tag:foo ");
    expect(from).toBe("tag:foo ".length);
    expect(options).toEqual([
      {
        label: "hostname",
        type: "keyword",
        detail: "Search term",
        apply: "hostname:",
      },
      { label: "cpu", type: "keyword", detail: "Search term", apply: "cpu." },
      { label: "tag", type: "keyword", detail: "Search term", apply: "tag:" },
      ...LOGICAL_OPERATORS.map((label) => ({
        label,
        type: "operator",
        detail: "Logical operator",
      })),
    ]);
  });

  it("replaces only the active segment, even on later lines and after quotes", async () => {
    for (const [prefix, partial] of [
      ["tag:ubuntu\n", "access-gr"],
      ["tag:server AND cpu.", "ven"],
      ["profile:usg:1:", "in-pro"],
      ['alert:"', "com"],
    ] as const) {
      expect((await complete(prefix + partial)).from).toBe(prefix.length);
    }
  });

  it("keeps feature-gated suggestions local to the editor", async () => {
    const limited = createSearchLanguage(["profile"], {
      profileTypes: ["script"],
      usgStatuses: [],
      wslStatuses: [],
    });
    expect(
      (await complete("profile:", limited)).options.map(({ label }) => label),
    ).toEqual(["script"]);
    expect((await complete("profile:usg:1:", limited)).options).toEqual([]);
    expect((await complete("profile:wsl:1:", limited)).options).toEqual([]);
    expect(
      (await complete("profile:usg:1:")).options.map(({ label }) => label),
    ).toEqual(config.usgStatuses);
  });

  it("completes hardware roots, attributes and values", async () => {
    const hardware = createSearchLanguage(HARDWARE_ROOT_KEYS, config);
    expect(
      (await complete("", hardware)).options
        .filter(({ type }) => type === "keyword")
        .map(({ apply }) => apply),
    ).toEqual(HARDWARE_ROOT_KEYS.map((root) => `${root}.`));
    for (const root of HARDWARE_ROOT_KEYS) {
      expect((await complete(`${root}.`)).options).toEqual(
        HARDWARE_ATTRIBUTES[root].map((label) => ({
          label,
          type: "property",
          detail: `${root} attribute`,
          apply: `${label}:`,
        })),
      );
      for (const attr of HARDWARE_ATTRIBUTES[root]) {
        expect((await complete(`${root}.${attr}:`)).options).toEqual(
          text("<value>", "Hardware property value"),
        );
      }
    }
    expect((await complete("unknown.")).options[0]?.label).toBe("hostname");
  });

  it.each<[string, Completion[]]>([
    ["alert:", enums(ALERT_TYPES, "Alert Type")],
    ["license-type:", enums(LICENSE_TYPES, "License Type")],
    ["needs:", enums(["reboot", "license"], "Requirement")],
    ["has:", enums(["upgrade-profile"], "Feature")],
    ["has-pro-management:", enums(BOOLEANS, "Boolean")],
    [
      "release-upgrade:",
      enums(DISTRIBUTION_UPGRADE_STATUSES, "Release Upgrade Status"),
    ],
    ["profile:", enums(config.profileTypes, "Profile Type")],
    ["profile:usg:", text("<profile_id>", "ID for usg")],
    ["profile:usg:1:", enums(config.usgStatuses, "Audit Result")],
    ["profile:wsl:1:", enums(config.wslStatuses, "Compliance Status")],
    ["annotation:", text("<key>", "Annotation Key")],
    ["annotation:key:", text("<string>", "Value substring match")],
    ["profile:script:1:", []],
    ["unknown:", []],
    ["alert:type:extra:", []],
    ["annotation:key:value:", []],
  ])("offers context-specific values for %s", async (query, expected) => {
    expect((await complete(query)).options).toEqual(expected);
  });
});

describe("saved-search completion in the editor", () => {
  // jsdom lacks Range geometry, which CodeMirror measures when it scrolls an
  // accepted completion into view.
  beforeAll(() => {
    Range.prototype.getClientRects = () =>
      document.createElement("span").getClientRects();
    Range.prototype.getBoundingClientRect = () =>
      document.createElement("span").getBoundingClientRect();
  });

  afterAll(() => {
    Reflect.deleteProperty(Range.prototype, "getClientRects");
    Reflect.deleteProperty(Range.prototype, "getBoundingClientRect");
  });

  function createView(doc: string) {
    const view = new EditorView({
      doc,
      selection: { anchor: doc.length },
      extensions: [
        language,
        autocompletion({ activateOnCompletion: activateOnSeparator }),
      ],
      parent: document.body,
    });
    onTestFinished(() => {
      view.destroy();
    });
    return view;
  }

  async function acceptSuggestion(doc: string) {
    const view = createView(doc);
    startCompletion(view);
    await vi.waitFor(() => {
      expect(acceptCompletion(view)).toBe(true);
    });
    return view;
  }

  it.each<[string, string, readonly string[]]>([
    ["tag:server AND cp", "tag:server AND cpu.", HARDWARE_ATTRIBUTES.cpu],
    ["cpu.ven", "cpu.vendor:", ["<value>"]],
  ])(
    "reopens suggestions after accepting a separator in %j",
    async (doc, accepted, next) => {
      const view = await acceptSuggestion(doc);
      expect(view.state.doc.toString()).toBe(accepted);
      await vi.waitFor(() => {
        expect(
          currentCompletions(view.state)
            .map(({ label }) => label)
            .toSorted(),
        ).toEqual(next.toSorted());
      });
    },
  );

  it("keeps the key and closes suggestions after accepting a value", async () => {
    const view = await acceptSuggestion("needs:reb");
    expect(view.state.doc.toString()).toBe("needs:reboot");
    expect(completionStatus(view.state)).toBeNull();
  });

  it.each<[string, string, string[]]>([
    ["hostname:web-01 AND hostname:", "w", ["web"]],
    ["hostname:web-01 AND tag", ":", []],
  ])(
    "falls back to words in the query only while a word is typed (%j + %j)",
    async (doc, typed, expected) => {
      const view = createView(doc);
      view.dispatch({
        changes: { from: doc.length, insert: typed },
        selection: { anchor: doc.length + typed.length },
        userEvent: "input.type",
      });
      await vi.waitFor(() => {
        expect(completionStatus(view.state)).not.toBe("pending");
      });
      expect(currentCompletions(view.state).map(({ label }) => label)).toEqual(
        expected,
      );
    },
  );
});
