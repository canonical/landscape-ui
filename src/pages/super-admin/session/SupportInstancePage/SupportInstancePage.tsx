import { AppErrorBoundary } from "@/components/layout/AppErrorBoundary";
import PageMain from "@/components/layout/PageMain";
import { SupportInstanceContainer } from "@/features/super-admin";
import type { FC } from "react";
import { useParams } from "react-router";

const SupportInstancePage: FC = () => {
  const {
    name = "",
    instanceId,
    childInstanceId,
  } = useParams<{
    name: string;
    instanceId: string;
    childInstanceId: string;
  }>();

  return (
    <PageMain>
      {/* The container reads the instance above PageContent's own boundary. */}
      <AppErrorBoundary key={[name, instanceId, childInstanceId].join("/")}>
        <SupportInstanceContainer
          name={name}
          instanceId={instanceId}
          childInstanceId={childInstanceId}
        />
      </AppErrorBoundary>
    </PageMain>
  );
};

export default SupportInstancePage;
