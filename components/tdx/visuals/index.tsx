import type { ReactElement } from "react";
import { AgentVisual } from "./AgentVisual";
import { AIVideoVisual } from "./AIVideoVisual";
import { AutomationVisual } from "./AutomationVisual";
import { CreativeStudioVisual } from "./CreativeStudioVisual";
import { FunnelVisual } from "./FunnelVisual";
import { PerformanceVisual } from "./PerformanceVisual";
import { SocialVisual } from "./SocialVisual";

// Registry of original SVG/CSS illustrations for commercial pages. Each visual is decorative
// (aria-hidden) unless it carries information, and must work without JavaScript.
const REGISTRY: Record<string, () => ReactElement> = {
  performance: PerformanceVisual,
  social: SocialVisual,
  funnels: FunnelVisual,
  agents: AgentVisual,
  automation: AutomationVisual,
  "creative-studio": CreativeStudioVisual,
  "ai-video": AIVideoVisual,
};

export function Visual({ name }: { name: string }) {
  const V = REGISTRY[name];
  if (!V) {
    return <div aria-hidden="true" className="aspect-square w-full rounded-[32px] border border-white/10 bg-tdx-night" />;
  }
  return <V />;
}
