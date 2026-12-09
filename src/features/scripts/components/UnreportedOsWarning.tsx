import { Notification } from "@canonical/react-components";

interface UnreportedOsWarningProps {
  readonly title?: string;
}

export default function UnreportedOsWarning({
  title = "Operating system not reported",
}: UnreportedOsWarningProps) {
  return (
    <Notification severity="caution" title={title}>
      Only Linux instances with the ScriptExecution plugin enabled can run
      scripts
    </Notification>
  );
}
