"use client";

import { EvidenceForm } from "@/app/_ui/evidence-form";
import { Card, NeedRole, RoleHeader, ROLE_COLOR, useMe } from "@/app/_ui/kit";

export default function NewEvidencePage() {
  const me = useMe();
  if (!me || (me.kind !== "people" && me.kind !== "agency"))
    return (
      <main className="px-4 py-12">
        <NeedRole me={me} kinds={["people", "agency"]} what="Log in to file evidence, or submit an anonymous tip." />
      </main>
    );
  const color = ROLE_COLOR[me.kind];
  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
      <RoleHeader
        role={`${me.kind === "agency" ? "Agency" : "People"} · ${me.label}`}
        title="Enter evidence"
        sub={me.kind === "agency" ? "Your agency signs an Evidence credential and presents it to the court hearing the case." : "The case's agency signs your evidence as an Evidence credential with you as the filer. You choose whether the court sees your name."}
        color={color}
      />
      <Card accent={color}>
        <EvidenceForm mode={me.kind} color={color} />
      </Card>
    </main>
  );
}
