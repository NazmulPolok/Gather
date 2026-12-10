import Archive from 'lucide-react-native/icons/archive';
import Ban from 'lucide-react-native/icons/ban';
import Bell from 'lucide-react-native/icons/bell';
import BellOff from 'lucide-react-native/icons/bell-off';
import Bookmark from 'lucide-react-native/icons/bookmark';
import Camera from 'lucide-react-native/icons/camera';
import Check from 'lucide-react-native/icons/check';
import CheckCheck from 'lucide-react-native/icons/check-check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import Copy from 'lucide-react-native/icons/copy';
import Download from 'lucide-react-native/icons/download';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import FileText from 'lucide-react-native/icons/file-text';
import Flag from 'lucide-react-native/icons/flag';
import Forward from 'lucide-react-native/icons/forward';
import Globe from 'lucide-react-native/icons/globe';
import Heart from 'lucide-react-native/icons/heart';
import House from 'lucide-react-native/icons/house';
import Image from 'lucide-react-native/icons/image';
import Info from 'lucide-react-native/icons/info';
import Lock from 'lucide-react-native/icons/lock';
import LogOut from 'lucide-react-native/icons/log-out';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Mic from 'lucide-react-native/icons/mic';
import Moon from 'lucide-react-native/icons/moon';
import Newspaper from 'lucide-react-native/icons/newspaper';
import Pause from 'lucide-react-native/icons/pause';
import Pencil from 'lucide-react-native/icons/pencil';
import Pin from 'lucide-react-native/icons/pin';
import CirclePlay from 'lucide-react-native/icons/circle-play';
import Plus from 'lucide-react-native/icons/plus';
import Reply from 'lucide-react-native/icons/reply';
import Search from 'lucide-react-native/icons/search';
import Send from 'lucide-react-native/icons/send';
import Settings from 'lucide-react-native/icons/settings';
import Share2 from 'lucide-react-native/icons/share-2';
import ShoppingBag from 'lucide-react-native/icons/shopping-bag';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Smile from 'lucide-react-native/icons/smile';
import Sun from 'lucide-react-native/icons/sun';
import ThumbsUp from 'lucide-react-native/icons/thumbs-up';
import Trash2 from 'lucide-react-native/icons/trash-2';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import User from 'lucide-react-native/icons/user';
import Users from 'lucide-react-native/icons/users';
import Video from 'lucide-react-native/icons/video';
import WifiOff from 'lucide-react-native/icons/wifi-off';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';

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
