import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import date from "@/libs/date";
import {
  instances,
  windowsInstanceWithUbuntuPro,
} from "@/tests/mocks/instance";
import { renderWithProviders } from "@/tests/render";
import type { Instance, UbuntuProInfo } from "@/types/Instance";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SupportInstanceUbuntuPro from "./SupportInstanceUbuntuPro";

const ACME = "acme";

const isAttached = (
  instance: Instance,
): instance is Instance & {
  ubuntu_pro_info: UbuntuProInfo & {
    services: NonNullable<UbuntuProInfo["services"]>;
  };
} =>
  !!instance.ubuntu_pro_info?.attached &&
  !!instance.ubuntu_pro_info.services?.length;

const attachedInstance = instances.find(isAttached);
assert(attachedInstance);
const { ubuntu_pro_info: proInfo } = attachedInstance;

const enabledService = proInfo.services.find(
  ({ status }) => status === "enabled",
);
const disabledService = proInfo.services.find(
  ({ status }) => status === "disabled",
);
assert(enabledService && disabledService);

const detachedInstance = instances.find(
  ({ ubuntu_pro_info }) => ubuntu_pro_info && !ubuntu_pro_info.attached,
);
const unreportedInstance = instances.find(
  ({ ubuntu_pro_info }) => !ubuntu_pro_info,
);
assert(detachedInstance && unreportedInstance);

const renderTab = (instance: Instance) =>
  renderWithProviders(
    <SupportInstanceUbuntuPro name={ACME} instance={instance} />,
  );

const getServiceRow = (serviceName: string) => {
  const row = screen.getByRole("cell", { name: serviceName }).closest("tr");
  assert(row);

  return row;
};

const getIconHref = (row: HTMLElement) =>
  row.querySelector("use")?.getAttribute("href");

describe("SupportInstanceUbuntuPro", () => {
  it("shows the subscription the instance is attached to", () => {
    renderTab(attachedInstance);

    expect(screen.getByText("Account information")).toBeInTheDocument();
    expect(screen.getByText("Account")).toBeInTheDocument();
    expect(screen.getByText(proInfo.account?.name ?? "")).toBeInTheDocument();
    expect(screen.getByText("Valid until")).toBeInTheDocument();
    expect(
      screen.getByText(date(proInfo.expires).format(DISPLAY_DATE_TIME_FORMAT)),
    ).toBeInTheDocument();
    expect(screen.getByText("Technical support level")).toBeInTheDocument();
    expect(
      screen.getByText(proInfo.contract?.tech_support_level ?? ""),
    ).toBeInTheDocument();
  });

  it("lists the services of the subscription", () => {
    renderTab(attachedInstance);

    expect(screen.getByText("Services")).toBeInTheDocument();
    for (const column of ["Name", "Entitled", "Status", "Description"]) {
      expect(
        screen.getByRole("columnheader", { name: column }),
      ).toBeInTheDocument();
    }

    const [, ...bodyRows] = screen.getAllByRole("row");
    expect(bodyRows).toHaveLength(proInfo.services.length);

    const row = getServiceRow(enabledService.name);
    expect(row).toHaveTextContent(enabledService.entitled ?? "");
    expect(row).toHaveTextContent("enabled");
    expect(row).toHaveTextContent(enabledService.description);
  });

  it("tells an enabled service from the others by icon shape, not only by colour", () => {
    renderTab(attachedInstance);

    const enabledIcon = getIconHref(getServiceRow(enabledService.name));
    const disabledIcon = getIconHref(getServiceRow(disabledService.name));

    expect(enabledIcon).toContain("success");
    expect(disabledIcon).toBeTruthy();
    expect(disabledIcon).not.toEqual(enabledIcon);
  });

  it("lists what a simulated subscription would enable", () => {
    renderTab(windowsInstanceWithUbuntuPro);

    expect(
      screen.getByRole("columnheader", { name: "Auto enabled" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Status" }),
    ).not.toBeInTheDocument();
  });

  it("is read-only: no token and no token actions", () => {
    renderTab(attachedInstance);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.queryByText("Token")).not.toBeInTheDocument();
  });

  it("says so when the subscription has no services", () => {
    renderTab({
      ...attachedInstance,
      ubuntu_pro_info: { ...proInfo, services: undefined },
    });

    expect(screen.getByText("No services found.")).toBeInTheDocument();
  });

  it.each([
    ["is not attached", detachedInstance],
    ["reports no Ubuntu Pro information", unreportedInstance],
  ])(
    "shows the empty state, without an attach action, when the instance %s",
    (_, instance) => {
      renderTab(instance);

      const title = screen.getByText("No Ubuntu Pro entitlement");
      const emptyState = title.parentElement;
      assert(emptyState);

      expect(within(emptyState).queryAllByRole("button")).toHaveLength(0);
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(screen.queryByText("Account information")).not.toBeInTheDocument();
    },
  );
});
