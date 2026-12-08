import { API_URL_OLD } from "@/constants";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { isAction } from "@/tests/server/handlers/_helpers";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { EditorView } from "@codemirror/view";
import { http, HttpResponse } from "msw";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import CreateScriptForm from "./CreateScriptForm";

vi.mock("@/components/form/CodeEditor", async () =>
  vi.importActual("../../../../components/form/CodeEditor"),
);

describe("CreateScriptForm with the real CodeEditor", () => {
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

  it("submits edited editor content through Formik", async () => {
    const createScript = vi.fn();
    server.use(
      http.post(API_URL_OLD, async ({ request }) => {
        if (!isAction(request, "CreateScript")) return;
        const params = new URLSearchParams(await request.text());
        createScript({
          code: atob(params.get("code") ?? ""),
          title: params.get("title"),
        });
        return HttpResponse.json({ id: 99 });
      }),
    );

    renderWithProviders(
      <CreateScriptForm onSuccess={vi.fn()} onCancel={vi.fn()} />,
    );

    const editor = await screen.findByRole("textbox", { name: "Code" });
    const view = EditorView.findFromDOM(editor);
    if (!view) throw new Error("Editor not mounted");
    expect(view.state.doc.toString()).toBe("#!/bin/bash");

    await act(async () => {
      view.dispatch({
        changes: { from: view.state.doc.length, insert: "\necho hello" },
      });
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Hello" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add script" }));

    await waitFor(() => {
      expect(createScript).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "#!/bin/bash\necho hello",
          title: "Hello",
        }),
      );
    });
  });
});
