import {
  BookOpen,
  Brain,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
import type { HabitColorKey, HabitIconKey } from "@/lib/database/schema";

export const HABIT_ICON_OPTIONS: { key: HabitIconKey; label: string }[] = [
  { key: "flame", label: "Streak" },
  { key: "book-open", label: "Reading" },
  { key: "heart", label: "Faith / Love" },
  { key: "footprints", label: "Steps" },
  { key: "droplets", label: "Water" },
  { key: "sparkles", label: "Mindful" },
  { key: "sun", label: "Morning" },
  { key: "dumbbell", label: "Workout" },
  { key: "brain", label: "Study" },
  { key: "moon", label: "Evening" },
];

export const HABIT_COLOR_STYLES: Record<
  HabitColorKey,
  { label: string; bg: string; bar: string; ring: string }
> = {
  pink: {
    label: "Pastel Pink",
    bg: "bg-pastel-pink text-[#4D2D3D]",
    bar: "bg-[#DF8EB2]",
    ring: "border-[#E9A8C2]",
  },
  lavender: {
    label: "Lavender",
    bg: "bg-pastel-lavender text-[#3B3054]",
    bar: "bg-[#9C88DF]",
    ring: "border-[#B9A7EA]",
  },
  blue: {
    label: "Baby Blue",
    bg: "bg-pastel-blue text-[#263F59]",
    bar: "bg-[#79AEE0]",
    ring: "border-[#9EC4EC]",
  },
  mint: {
    label: "Mint Green",
    bg: "bg-pastel-mint text-[#244A3A]",
    bar: "bg-[#67BA94]",
    ring: "border-[#9AD4BA]",
  },
  cream: {
    label: "Cream",
    bg: "bg-pastel-cream text-[#393746] border border-border/70",
    bar: "bg-[#C7B299]",
    ring: "border-border",
  },
  peach: {
    label: "Peach",
    bg: "bg-pastel-peach text-[#543824]",
    bar: "bg-[#DF9464]",
    ring: "border-[#F2B993]",
  },
};

export function HabitIcon({
  name,
  className,
}: {
  name: HabitIconKey;
  className?: string;
}) {
  switch (name) {
    case "book-open":
      return <BookOpen className={className} />;
    case "heart":
      return <Heart className={className} />;
    case "footprints":
      return <Footprints className={className} />;
    case "droplets":
      return <Droplets className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "sun":
      return <Sun className={className} />;
    case "dumbbell":
      return <Dumbbell className={className} />;
    case "brain":
      return <Brain className={className} />;
    case "moon":
      return <Moon className={className} />;
    default:
      return <Flame className={className} />;
  }
}
