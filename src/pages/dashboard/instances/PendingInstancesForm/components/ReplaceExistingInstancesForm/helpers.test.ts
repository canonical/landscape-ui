import { instances, pendingInstances } from "@/tests/mocks/instance";
import { describe, expect, it } from "vitest";
import { getAcceptRequests } from "./helpers";

const [pendingA, pendingB, pendingC] = pendingInstances;
const [existingA, existingB, existingC] = instances;
assert(pendingA && pendingB && pendingC);
assert(existingA && existingB && existingC);

describe("getAcceptRequests", () => {
  it("batches replacements that share an access group into one request", () => {
    const requests = getAcceptRequests([
      { pending: pendingA, existing: { ...existingA, access_group: "server" } },
      { pending: pendingB, existing: { ...existingB, access_group: "global" } },
      { pending: pendingC, existing: { ...existingC, access_group: "server" } },
    ]);

    expect(requests.map(({ params }) => params)).toEqual([
      {
        access_group: "server",
        computer_ids: [pendingA.id, pendingC.id],
        existing_ids: {
          [pendingA.id]: existingA.id,
          [pendingC.id]: existingC.id,
        },
      },
      {
        access_group: "global",
        computer_ids: [pendingB.id],
        existing_ids: { [pendingB.id]: existingB.id },
      },
    ]);
  });

  it("returns no requests without replacements", () => {
    expect(getAcceptRequests([])).toEqual([]);
  });
});
