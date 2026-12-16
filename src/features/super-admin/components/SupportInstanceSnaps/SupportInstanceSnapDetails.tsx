import InfoGrid from "@/components/layout/InfoGrid";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import type { InstalledSnap } from "@/features/snaps";
import date from "@/libs/date";
import type { FC } from "react";

interface SupportInstanceSnapDetailsProps {
  readonly installedSnap: InstalledSnap;
}

/** An installed snap's details, read-only. */
const SupportInstanceSnapDetails: FC<SupportInstanceSnapDetailsProps> = ({
  installedSnap,
}) => (
  <InfoGrid spaced>
    <InfoGrid.Item label="Name" large value={installedSnap.snap.name} />

    <InfoGrid.Item label="Channel" value={installedSnap.tracking_channel} />
    <InfoGrid.Item label="Version" value={installedSnap.version} />

    <InfoGrid.Item label="Confinement" value={installedSnap.confinement} />
    <InfoGrid.Item
      label="Held until"
      value={
        date(installedSnap.held_until).isValid()
          ? date(installedSnap.held_until).format(DISPLAY_DATE_TIME_FORMAT)
          : null
      }
    />

    <InfoGrid.Item label="Summary" large value={installedSnap.snap.summary} />

    <InfoGrid.Item
      label="Publisher"
      large
      value={installedSnap.snap.publisher.username}
    />
  </InfoGrid>
);

export default SupportInstanceSnapDetails;
