import {
  Archive,
  Ban,
  Bell,
  BellOff,
  Bookmark,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Copy,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Forward,
  Globe,
  Heart,
  House,
  Image,
  Info,
  Lock,
  LogOut,
  MessageCircle,
  Mic,
  Moon,
  Newspaper,
  Pause,
  Pencil,
  Pin,
  CirclePlay,
  Plus,
  Reply,
  Search,
  Send,
  Settings,
  Share2,
  ShoppingBag,
  Smartphone,
  Smile,
  Sun,
  ThumbsUp,
  Trash2,
  TriangleAlert,
  User,
  Users,
  Video,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { sizes } from '@/theme/tokens';

export const ICONS = {
  archive: Archive,
  ban: Ban,
  bell: Bell,
  'bell-off': BellOff,
  bookmark: Bookmark,
  camera: Camera,
  check: Check,
  'check-check': CheckCheck,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  alert: CircleAlert,
  'check-circle': CircleCheck,
  clock: Clock,
  copy: Copy,
  download: Download,
  more: Ellipsis,
  eye: Eye,
  'eye-off': EyeOff,
  file: FileText,
  flag: Flag,
  globe: Globe,
  heart: Heart,
  home: House,
  image: Image,
  info: Info,
  lock: Lock,
  'log-out': LogOut,
  message: MessageCircle,
  mic: Mic,
  moon: Moon,
  news: Newspaper,
  edit: Pencil,
  pause: Pause,
  forward: Forward,
  pin: Pin,
  play: CirclePlay,
  plus: Plus,
  reply: Reply,
  search: Search,
  send: Send,
  settings: Settings,
  share: Share2,
  shop: ShoppingBag,
  phone: Smartphone,
  smile: Smile,
  sun: Sun,
  like: ThumbsUp,
  trash: Trash2,
  warning: TriangleAlert,
  user: User,
  users: Users,
  video: Video,
  'wifi-off': WifiOff,
  close: X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

/** Outline vector icon: 1.75 px stroke, rounded caps and joins (the project iconography standard). */
export function Icon({
  name,
  size = sizes.iconMd,
  color,
  strokeWidth = sizes.iconStrokeWidth,
}: IconProps) {
  const { colors } = useTheme();
  const Glyph = ICONS[name];
  return (
    <Glyph
      size={size}
      color={color ?? colors.ink}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}
