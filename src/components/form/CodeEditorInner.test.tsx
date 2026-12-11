import {
  autocompletion,
  completeAnyWord,
  completionStatus,
  pickedCompletion,
  selectedCompletion,
  startCompletion,
} from "@codemirror/autocomplete";
import { undo } from "@codemirror/commands";
import { EditorState, StateEffect } from "@codemirror/state";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Activity } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import CodeEditorInner from "./CodeEditorInner";

const getTheme = vi.hoisted(() => vi.fn(() => ({ isDarkMode: true })));
vi.mock("@/context/theme", () => ({ useTheme: getTheme }));

function getView() {
  const view = EditorView.findFromDOM(screen.getByRole("textbox"));
  if (!view) throw new Error("Editor not mounted");
  return view;
}

describe("CodeEditorInner", () => {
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

  it("syncs file uploads without echoing changes and keeps undo across rerenders", () => {
    const onChange = vi.fn();
    const props = { label: "Code", defaultValue: "#!/bin/bash", onChange };
    const { rerender, unmount } = render(
      <CodeEditorInner {...props} value="" />,
    );
    const view = getView();
    expect(view.state.doc.toString()).toBe("#!/bin/bash");
    rerender(<CodeEditorInner {...props} value="uploaded" />);
    expect(view.state.doc.toString()).toBe("uploaded");
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      view.dispatch({ changes: { from: view.state.doc.length, insert: "!" } });
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("uploaded!");
    rerender(
      <CodeEditorInner {...props} value="uploaded!" warning="Check the code" />,
    );
    expect(getView()).toBe(view);
    act(() => {
      undo(view);
    });
    expect(view.state.doc.toString()).toBe("uploaded");
    rerender(<CodeEditorInner {...props} value="" />);
    expect(view.state.doc.toString()).toBe("");
    unmount();
    expect(view.dom.isConnected).toBe(false);
  });

  it("keeps a read-only preview selectable and reports blur only outside the control", () => {
    const onBlur = vi.fn();
    render(
      <CodeEditorInner
        label="Code"
        value="key: value"
        language="yaml"
        readOnly
        onBlur={onBlur}
      />,
    );
    const editor = screen.getByRole("textbox", { name: "Code" });
    expect(editor).toHaveAttribute("aria-readonly", "true");
    expect(editor).toHaveAttribute("contenteditable", "false");
    expect(editor).not.toHaveAttribute("aria-describedby");
    expect(editor).not.toHaveAccessibleDescription();
    expect(getView().dom.querySelector(".cm-cursorLayer")).toBeNull();
    fireEvent.blur(editor, { relatedTarget: getView().dom });
    expect(onBlur).not.toHaveBeenCalled();
    fireEvent.blur(editor, { relatedTarget: document.body });
    expect(onBlur).toHaveBeenCalledOnce();
  });

  it("preserves edits when an Activity recreates the editor view", () => {
    const onChange = vi.fn();
    const props = { label: "Code", onChange };
    const { rerender } = render(
      <Activity mode="visible">
        <CodeEditorInner {...props} value="echo hi" />
      </Activity>,
    );
    const view = getView();
    act(() => {
      view.dispatch({ changes: { from: view.state.doc.length, insert: "!" } });
    });
    rerender(
      <Activity mode="visible">
        <CodeEditorInner {...props} value="echo hi!" />
      </Activity>,
    );
    rerender(
      <Activity mode="hidden">
        <CodeEditorInner {...props} value="echo hi!" />
      </Activity>,
    );
    rerender(
      <Activity mode="visible">
        <CodeEditorInner {...props} value="echo hi!" />
      </Activity>,
    );
    const restored = getView();
    expect(restored).not.toBe(view);
    expect(restored.state.doc.toString()).toBe("echo hi!");
    expect(onChange).toHaveBeenCalledExactlyOnceWith("echo hi!");
    act(() => {
      restored.dispatch({
        changes: { from: restored.state.doc.length, insert: "!" },
      });
    });
    expect(onChange).toHaveBeenLastCalledWith("echo hi!!");
  });

  it("switches theme and query layout without losing selection or validation", () => {
    const props = { label: "Search query", value: "id:7", required: true };
    const { rerender } = render(<CodeEditorInner {...props} />);
    const view = getView();
    act(() => {
      view.dispatch({ selection: { anchor: 3 } });
    });
    expect(view.state.facet(EditorView.darkTheme)).toBe(true);
    getTheme.mockReturnValueOnce({ isDarkMode: false });
    rerender(
      <CodeEditorInner
        {...props}
        wrapLines
        showGutter={false}
        error="Invalid query"
      />,
    );
    expect(view.state.facet(EditorView.darkTheme)).toBe(false);
    expect(view.state.selection.main.head).toBe(3);
    expect(view.dom.querySelector(".cm-gutters")).toBeNull();
    expect(view.contentDOM).toHaveClass("cm-lineWrapping");
    const input = screen.getByRole("textbox", { name: "Search query" });
    expect(input).toHaveAttribute("aria-required", "true");
    expect(screen.getByText("Search query")).toHaveClass("is-required");
    expect(input).toHaveAccessibleDescription(/Invalid query/);
  });

  it("indents with Tab and lets Esc then Tab move focus out", () => {
    render(<CodeEditorInner label="Code" value="echo hi" />);
    const view = getView();
    const tab = { key: "Tab", keyCode: 9 };
    expect(fireEvent.keyDown(view.contentDOM, tab)).toBe(false);
    expect(view.state.doc.toString()).toBe("  echo hi");
    fireEvent.keyDown(view.contentDOM, { key: "Escape", keyCode: 27 });
    expect(fireEvent.keyDown(view.contentDOM, tab)).toBe(true);
    expect(view.state.doc.toString()).toBe("  echo hi");
    const hint =
      "To move focus out of the editor, press Escape, then Tab. If a menu is open or text is selected, press Escape again to close them before pressing Tab.";
    expect(screen.getByText(hint)).toBeVisible();
    expect(view.contentDOM).toHaveAccessibleDescription(hint);
  });

  it("clears selected text before Esc then Tab can leave the editor", () => {
    render(<CodeEditorInner label="Code" value="echo hi" />);
    const view = getView();
    act(() => {
      view.dispatch({ selection: { anchor: 0, head: 4 } });
    });
    const escape = { key: "Escape", keyCode: 27 };
    expect(fireEvent.keyDown(view.contentDOM, escape)).toBe(false);
    expect(view.state.selection.main.empty).toBe(true);
    expect(fireEvent.keyDown(view.contentDOM, escape)).toBe(true);
    expect(fireEvent.keyDown(view.contentDOM, { key: "Tab", keyCode: 9 })).toBe(
      true,
    );
    expect(view.state.doc.toString()).toBe("echo hi");
  });

  it.each<[string, "shell" | "yaml" | Extension, string, string, string]>([
    ["shell", "shell", "echo hi\nech", "ech", "echo"],
    ["YAML", "yaml", "key: value\nke", "ke", "key"],
    [
      "custom-language word fallback",
      EditorState.languageData.of(() => [{ autocomplete: completeAnyWord }]),
      "hostname:server AND hostname:ser",
      "ser",
      "server",
    ],
  ])(
    "accepts suggestions with Enter and Tab in %s",
    async (_name, language, doc, typedText, label) => {
      render(<CodeEditorInner label="Code" value={doc} language={language} />);
      const view = getView();
      act(() => {
        view.dispatch({
          selection: { anchor: doc.length },
          effects: StateEffect.appendConfig.of(
            autocompletion({ interactionDelay: 0 }),
          ),
        });
        startCompletion(view);
      });
      await vi.waitFor(() => {
        expect(selectedCompletion(view.state)?.label).toBe(label);
      });
      fireEvent.keyDown(view.contentDOM, { key: "Enter", keyCode: 13 });
      const completedDoc = `${doc.slice(0, -typedText.length)}${label}`;
      expect(view.state.doc.toString()).toBe(completedDoc);
      expect(completionStatus(view.state)).toBeNull();

      act(() => {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: doc },
          selection: { anchor: doc.length },
        });
        startCompletion(view);
      });
      await vi.waitFor(() => {
        expect(selectedCompletion(view.state)?.label).toBe(label);
      });
      expect(
        fireEvent.keyDown(view.contentDOM, { key: "Tab", keyCode: 9 }),
      ).toBe(false);
      expect(view.state.doc.toString()).toBe(completedDoc);
      expect(completionStatus(view.state)).toBeNull();
    },
  );

  it("reopens completion only for options accepted by activateOnCompletion", () => {
    const pick = (view: EditorView) => {
      const completion = { label: "key", apply: "key:" };
      act(() => {
        view.dispatch({
          changes: { from: view.state.doc.length, insert: completion.apply },
          userEvent: "input.complete",
          annotations: pickedCompletion.of(completion),
        });
      });
    };
    const props = { label: "Code", value: "" };
    const { rerender } = render(
      <CodeEditorInner {...props} activateOnCompletion={() => true} />,
    );
    const view = getView();
    pick(view);
    expect(completionStatus(view.state)).not.toBeNull();

    rerender(<CodeEditorInner {...props} />);
    act(() => {
      view.dispatch({ selection: { anchor: 0 } });
    });
    pick(view);
    expect(completionStatus(view.state)).toBeNull();
  });

  it("edits every occurrence selected with Ctrl+D", () => {
    render(<CodeEditorInner label="Code" value={"echo a\necho b"} />);
    const view = getView();
    const ctrlD = { key: "d", keyCode: 68, ctrlKey: true };
    fireEvent.keyDown(view.contentDOM, ctrlD);
    fireEvent.keyDown(view.contentDOM, ctrlD);
    expect(view.state.selection.ranges).toHaveLength(2);
    act(() => {
      view.dispatch(view.state.replaceSelection("printf"));
    });
    expect(view.state.doc.toString()).toBe("printf a\nprintf b");
  });

  it("colors shell tokens and YAML values like Monaco", () => {
    const colorOf = (text: string) => {
      const span = [
        ...getView().contentDOM.querySelectorAll(".cm-line span"),
      ].find((el) => el.textContent === text && !el.childElementCount);
      return span && getComputedStyle(span).color;
    };
    const { rerender } = render(
      <CodeEditorInner label="Code" value="#!/bin/bash" />,
    );
    expect(colorOf("#!/bin/bash")).toBe("rgb(221, 106, 111)");
    getTheme.mockReturnValueOnce({ isDarkMode: false });
    rerender(<CodeEditorInner label="Code" value="echo --flag" />);
    expect(colorOf("--flag")).toBe("rgb(215, 0, 0)");
    getTheme.mockReturnValueOnce({ isDarkMode: true });
    rerender(<CodeEditorInner label="Code" value="# comment" />);
    expect(colorOf("# comment")).toBe("rgb(106, 153, 85)");
    rerender(
      <CodeEditorInner
        label="Code"
        language="yaml"
        value={
          '---\nport: 22\nenabled: true\nmask: 0x1F\nquoted: "7"\n8: 1.2.3'
        }
      />,
    );
    expect(
      getView().contentDOM.querySelector(".cm-line")?.querySelector("span"),
    ).toBeNull();
    expect(colorOf("22")).toBe("rgb(181, 206, 168)");
    expect(colorOf("true")).toBe("rgb(86, 156, 214)");
    expect(colorOf("0x1F")).toBe("rgb(91, 180, 152)");
    expect(colorOf('"7"')).toBe("rgb(206, 145, 120)");
    expect(colorOf("8")).toBe("rgb(61, 201, 176)");
    expect(colorOf("1.2.3")).toBe("rgb(206, 145, 120)");
  });
});
