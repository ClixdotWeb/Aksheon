"use client";

import { useEffect } from "react";
import { rememberCampaign } from "@/lib/track";

/** Notes a campaign's link (?c=CODE) on arrival, so an order it leads to is counted for it. Renders nothing. */
export function CampaignCapture() {
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("c");
    if (c) rememberCampaign(c);
  }, []);
  return null;
}
