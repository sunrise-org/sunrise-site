"use client";

import { useSyncExternalStore } from "react";
import { CAPTURE_ID } from "@/lib/perf/sharing";
import PerfViewer from "./viewer";

const never = () => () => undefined;

// /perf/c/<id>: one prerendered page for every shared capture, which reads its id from the address once in the browser.
export function SharedCapture() {
  const id = useSyncExternalStore(never, () => location.pathname.split("/").at(-1) ?? "", () => "");
  if (!id) return <PerfViewer key="pending" captureId="pending" />;
  if (!CAPTURE_ID.test(id)) return <PerfViewer key="unknown" />;
  return <PerfViewer key={id} captureId={id} />;
}
