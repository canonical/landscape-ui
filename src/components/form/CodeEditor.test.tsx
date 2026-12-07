import { EditorView } from "@codemirror/view";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Form, Formik } from "formik";
import { describe, expect, it, vi } from "vitest";
import CodeEditor from "./CodeEditor";

vi.mock("@/context/theme", () => ({
  useTheme: () => ({ isDarkMode: false }),
}));

describe("CodeEditor", () => {
  it("shows the default script and submits edits through Formik", async () => {
    const onSubmit = vi.fn();
    const defaultScript = "#!/bin/bash";
    render(
      <Formik initialValues={{ code: "" }} onSubmit={onSubmit}>
        {({ values, setFieldValue }) => (
          <Form>
            <CodeEditor
              label="Script"
              value={values.code}
              defaultValue={defaultScript}
              onChange={(code) => void setFieldValue("code", code)}
            />
            <button type="submit">Submit</button>
          </Form>
        )}
      </Formik>,
    );

    const editor = await screen.findByRole("textbox", { name: "Script" });
    const view = EditorView.findFromDOM(editor);
    if (!view) throw new Error("Editor not mounted");
    expect(view.state.doc.toString()).toBe(defaultScript);

    await act(async () => {
      view.dispatch({
        changes: { from: view.state.doc.length, insert: "\necho hello" },
      });
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { code: `${defaultScript}\necho hello` },
        expect.any(Object),
      );
    });
  });
});
