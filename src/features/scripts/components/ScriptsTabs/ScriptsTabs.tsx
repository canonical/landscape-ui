import AppTabs from "@/components/AppTabs";
import { ProfilesProvider } from "@/context/profiles";
import type { FC } from "react";
import { lazy } from "react";
import { useLocation } from "react-router";

const ScriptsPanel = lazy(async () => import("../ScriptsContainer"));
const ScriptProfilesTab = lazy(
  async () => import("@/features/script-profiles/components/ScriptProfilesTab"),
);

const ScriptsTabs: FC = () => {
  const { pathname } = useLocation();

  return (
    <AppTabs
      aria-label="Scripts"
      items={[
        { id: "scripts", label: "Scripts", panel: <ScriptsPanel /> },
        {
          id: "profiles",
          label: "Profiles",
          panel: (
            <ProfilesProvider path={pathname}>
              <ScriptProfilesTab />
            </ProfilesProvider>
          ),
        },
      ]}
    />
  );
};

export default ScriptsTabs;
