import usePageParams from "@/hooks/usePageParams";
import type { SingleScript } from "../types";
import { useGetSingleScript } from "./useGetSingleScript";

export const useGetPageScript = ():
  | { script: SingleScript; isGettingScript: false }
  | { script: undefined; isGettingScript: true } => {
  const { name } = usePageParams();

  const { script, isScriptLoading, scriptError } = useGetSingleScript(
    Number(name),
    { enabled: !!name },
  );

  if (scriptError) {
    throw scriptError;
  }

  if (isScriptLoading) {
    return { script: undefined, isGettingScript: true };
  }

  if (!script) {
    throw new Error("Script not found");
  }

  return { script, isGettingScript: false };
};
