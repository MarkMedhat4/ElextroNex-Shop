import { Boxes, Factory, GraduationCap, Search, Wrench } from "lucide-react";

const ICONS = { boxes: Boxes, factory: Factory, graduation: GraduationCap, search: Search, wrench: Wrench } as const;
export const SERVICE_ICONS = Object.keys(ICONS);
export function ServiceIcon({ name, size = 24 }: { name: string; size?: number }) {
  const Icon = ICONS[name as keyof typeof ICONS] ?? Wrench;
  return <Icon size={size} aria-hidden />;
}
