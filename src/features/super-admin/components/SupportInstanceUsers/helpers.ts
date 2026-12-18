import type { User } from "@/types/User";

/** The users whose username or full name contains `search`, in any case. */
export const filterUsers = (users: User[], search: string): User[] => {
  const term = search.trim().toUpperCase();

  if (!term) {
    return users;
  }

  return users.filter(
    ({ username, name }) =>
      username.toUpperCase().includes(term) ||
      !!name?.toUpperCase().includes(term),
  );
};

/** Whether `user` can log in, in words. */
export const getUserStatusLabel = ({ enabled }: User): string =>
  enabled ? "Unlocked" : "Locked";
