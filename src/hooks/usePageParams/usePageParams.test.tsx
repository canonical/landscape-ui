import type { PageParams } from "@/libs/pageParamsManager";
import { act, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import usePageParams from "./usePageParams";

const renderPageParams = (url: string) => {
  const wrapper = ({ children }: PropsWithChildren) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );

  const rendered = renderHook(
    () => ({ pageParams: usePageParams(), location: useLocation() }),
    { wrapper },
  );

  const set = (params: Partial<PageParams>) => {
    act(() => {
      rendered.result.current.pageParams.setPageParams(params);
    });
  };

  const search = () =>
    decodeURIComponent(rendered.result.current.location.search);

  return { ...rendered, set, search };
};

describe("usePageParams version param", () => {
  it("drops an orphan version when no side panel is open", () => {
    const { search } = renderPageParams("/scripts?tab=scripts&version=2");

    expect(search()).toBe("?tab=scripts");
  });

  it("resets the version when the side path changes", () => {
    const { set, search } = renderPageParams("/scripts?sidePath=view&name=1");

    set({ sidePath: ["view", "version"], version: "3" });
    expect(search()).toBe("?sidePath=view,version&name=1&version=3");

    set({ sidePath: ["view"] });
    expect(search()).toBe("?sidePath=view&name=1");
  });
});
