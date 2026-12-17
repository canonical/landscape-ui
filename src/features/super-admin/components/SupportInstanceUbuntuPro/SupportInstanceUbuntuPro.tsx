import Blocks from "@/components/layout/Blocks";
import EmptyState from "@/components/layout/EmptyState";
import InfoGrid from "@/components/layout/InfoGrid";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import date from "@/libs/date";
import type { UbuntuProService } from "@/types/Instance";
import type { FC } from "react";
import type { SupportInstanceTabProps } from "../../types";
import SupportInstanceUbuntuProServices from "./SupportInstanceUbuntuProServices";

const EMPTY_SERVICES: UbuntuProService[] = [];

/** The Ubuntu Pro tab of an instance in a support session: read-only. */
const SupportInstanceUbuntuPro: FC<SupportInstanceTabProps> = ({
  instance: { ubuntu_pro_info: proInfo },
}) => {
  if (!proInfo?.attached) {
    return (
      <EmptyState
        title="No Ubuntu Pro entitlement"
        body="This instance is not attached to an Ubuntu Pro entitlement."
      />
    );
  }

  return (
    <Blocks spaced>
      <Blocks.Item title="Account information">
        <InfoGrid>
          <InfoGrid.Item label="Account" value={proInfo.account?.name} />
          <InfoGrid.Item
            label="Valid until"
            value={
              proInfo.expires && date(proInfo.expires).isValid()
                ? date(proInfo.expires).format(DISPLAY_DATE_TIME_FORMAT)
                : null
            }
          />
          <InfoGrid.Item
            label="Technical support level"
            value={proInfo.contract?.tech_support_level}
          />
        </InfoGrid>
      </Blocks.Item>
      <Blocks.Item title="Services">
        <SupportInstanceUbuntuProServices
          services={proInfo.services ?? EMPTY_SERVICES}
          simulated={proInfo.simulated}
        />
      </Blocks.Item>
    </Blocks>
  );
};

export default SupportInstanceUbuntuPro;
