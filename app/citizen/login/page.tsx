import { Suspense } from "react";
import { PortalLogin } from "../../_ui/portal-login";

export default function Page() {
  return (
    <Suspense>
      <PortalLogin kind="people" />
    </Suspense>
  );
}
