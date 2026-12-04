"use client";

import { EvidenceForm } from "../_ui/evidence-form";
import { Card, RoleHeader, ROLE_COLOR } from "../_ui/kit";

export default function AnonymousPage() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
      <RoleHeader
        role="Anonymous · no login"
        title="Submit evidence anonymously"
        sub="The agency on the case signs your evidence, and it is presented to the court without any identity. The court can verify it is genuine and unaltered, but cannot see who sent it."
        color={ROLE_COLOR.public}
      />
      <Card accent={ROLE_COLOR.public}>
        <EvidenceForm mode="anonymous" color={ROLE_COLOR.public} />
      </Card>
    </main>
  );
}
