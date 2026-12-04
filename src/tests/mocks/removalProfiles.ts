import type { RemovalProfile } from "@/features/removal-profiles";

export const removalProfiles = [
  {
    id: 1,
    name: "profile-1",
    title: "Removal profile 1",
    access_group: "global",
    all_computers: false,
    cascade_to_children: false,
    days_without_exchange: 30,
    tags: ["alpha", "beta"],
    computers: {
      num_associated_computers: 1,
    },
  },
  {
    id: 2,
    name: "profile-2",
    title: "Removal profile 2",
    access_group: "global",
    all_computers: true,
    cascade_to_children: false,
    days_without_exchange: 14,
    tags: [],
    computers: {
      num_associated_computers: 1,
    },
  },
  {
    id: 3,
    name: "profile-long-title",
    title:
      "Removal profile with a very long title that should overflow with an ellipsis in the table",
    access_group: "global",
    all_computers: false,
    cascade_to_children: false,
    days_without_exchange: 7,
    tags: [],
    computers: {
      num_associated_computers: 0,
    },
  },
] as const satisfies RemovalProfile[];
