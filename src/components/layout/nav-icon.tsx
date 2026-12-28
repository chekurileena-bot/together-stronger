import {
  BarChart3,
  BookHeart,
  BookOpen,
  Calendar,
  Camera,
  CheckSquare,
  FileBarChart,
  Flame,
  Footprints,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Library,
  NotebookPen,
  Settings,
  Smartphone,
  Sparkles,
  StickyNote,
  Sun,
  Target,
  Timer,
  Trophy,
  Utensils,
  Wallet,
} from "lucide-react";
import type { NavIconKey } from "@/config/navigation";

interface NavIconProps {
  name: NavIconKey;
  className?: string;
}

export function NavIcon({ name, className }: NavIconProps) {
  switch (name) {
    case "layout-dashboard":
      return <LayoutDashboard className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "check-square":
      return <CheckSquare className={className} />;
    case "graduation-cap":
      return <GraduationCap className={className} />;
    case "target":
      return <Target className={className} />;
    case "flame":
      return <Flame className={className} />;
    case "bar-chart-3":
      return <BarChart3 className={className} />;
    case "book-open":
      return <BookOpen className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "heart-handshake":
      return <HeartHandshake className={className} />;
    case "notebook-pen":
      return <NotebookPen className={className} />;
    case "library":
      return <Library className={className} />;
    case "timer":
      return <Timer className={className} />;
    case "sticky-note":
      return <StickyNote className={className} />;
    case "footprints":
      return <Footprints className={className} />;
    case "smartphone":
      return <Smartphone className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "wallet":
      return <Wallet className={className} />;
    case "camera":
      return <Camera className={className} />;
    case "book-heart":
      return <BookHeart className={className} />;
    case "sun":
      return <Sun className={className} />;
    case "trophy":
      return <Trophy className={className} />;
    case "file-bar-chart":
      return <FileBarChart className={className} />;
    case "settings":
      return <Settings className={className} />;
  }
}
