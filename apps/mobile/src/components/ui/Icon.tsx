// Life OS Mobile — Unified Vector Icon Component
// Standards: NFR-A11Y-002, consistent 1.75 stroke-weight, semantic icon tokens

import React from 'react';
import type { ColorValue } from 'react-native';
import {
  Home,
  CheckSquare,
  LayoutGrid,
  Repeat,
  Wallet,
  FileText,
  Settings,
  Plus,
  Check,
  Calendar,
  Clock,
  Search,
  Filter,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Trash2,
  Edit3,
  Lock,
  Bell,
  Globe,
  Sun,
  Moon,
  Smartphone,
  AlertCircle,
  AlertTriangle,
  Info,
  Target,
  FolderKanban,
  DollarSign,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownLeft,
  Archive,
  Pin,
  Sparkles,
  Shield,
  LogOut,
  Download,
  Palette,
  X,
  MoreHorizontal,
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  ListChecks,
  LucideIcon,
} from 'lucide-react-native';

export type IconName =
  | 'home'
  | 'tasks'
  | 'habits'
  | 'finances'
  | 'notes'
  | 'settings'
  | 'grid'
  | 'plus'
  | 'check'
  | 'calendar'
  | 'clock'
  | 'search'
  | 'filter'
  | 'chevronRight'
  | 'chevronLeft'
  | 'chevronDown'
  | 'trash'
  | 'edit'
  | 'lock'
  | 'bell'
  | 'globe'
  | 'sun'
  | 'moon'
  | 'smartphone'
  | 'alertCircle'
  | 'alertTriangle'
  | 'info'
  | 'target'
  | 'projects'
  | 'dollar'
  | 'trendingUp'
  | 'trendingDown'
  | 'income'
  | 'expense'
  | 'archive'
  | 'pin'
  | 'sparkles'
  | 'shield'
  | 'logout'
  | 'download'
  | 'palette'
  | 'close'
  | 'more'
  | 'bold'
  | 'italic'
  | 'heading'
  | 'bulletList'
  | 'numberedList'
  | 'checklist';

const iconMap: Record<IconName, LucideIcon> = {
  home: Home,
  tasks: CheckSquare,
  habits: Repeat,
  finances: Wallet,
  notes: FileText,
  settings: Settings,
  grid: LayoutGrid,
  plus: Plus,
  check: Check,
  calendar: Calendar,
  clock: Clock,
  search: Search,
  filter: Filter,
  chevronRight: ChevronRight,
  chevronLeft: ChevronLeft,
  chevronDown: ChevronDown,
  trash: Trash2,
  edit: Edit3,
  lock: Lock,
  bell: Bell,
  globe: Globe,
  sun: Sun,
  moon: Moon,
  smartphone: Smartphone,
  alertCircle: AlertCircle,
  alertTriangle: AlertTriangle,
  info: Info,
  target: Target,
  projects: FolderKanban,
  dollar: DollarSign,
  trendingUp: TrendingUp,
  trendingDown: TrendingDown,
  income: ArrowDownLeft,
  expense: ArrowUpRight,
  archive: Archive,
  pin: Pin,
  sparkles: Sparkles,
  shield: Shield,
  logout: LogOut,
  download: Download,
  palette: Palette,
  close: X,
  more: MoreHorizontal,
  bold: Bold,
  italic: Italic,
  heading: Heading2,
  bulletList: List,
  numberedList: ListOrdered,
  checklist: ListChecks,
};

export interface IconProps {
  name: IconName;
  size?: number;
  color?: ColorValue | string;
  strokeWidth?: number;
}

export function Icon({ name, size = 20, color = 'currentColor', strokeWidth = 1.75 }: IconProps) {
  const Component = iconMap[name];
  if (!Component) {
    return null;
  }
  return <Component size={size} color={(color as string) ?? 'currentColor'} strokeWidth={strokeWidth} />;
}
