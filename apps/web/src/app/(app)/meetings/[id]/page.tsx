"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { MeetingView } from "./MeetingView";

function MeetingFromUrl() {
  const { id } = useParams<{ id: string }>();
  return <MeetingView id={id} />;
}

export default function MeetingPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <MeetingFromUrl />
    </Suspense>
  );
}
