"use client";

import { useId } from "react";
import {
  Archive,
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpFromLine,
  ArrowUpRight,
  Bot,
  Cloud,
  CloudDownload,
  CloudUpload,
  Braces,
  Bug,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronUp,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleMinus,
  CirclePlus,
  Clock,
  Code,
  Columns2,
  Copy,
  CornerUpLeft,
  CornerUpRight,
  Download,
  Ellipsis,
  Eraser,
  FileCode2,
  FileDiff,
  FileText,
  Folder,
  FolderGit2,
  FolderHeart,
  FolderOpen,
  FolderPlus,
  FolderSymlink,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  Hash,
  History,
  House,
  Image as ImageIcon,
  LayoutGrid,
  Info,
  KeyRound,
  Layers,
  LoaderCircle,
  MemoryStick,
  MessageSquare,
  MessageSquareText,
  Minus,
  Moon,
  Network,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  RefreshCcw,
  RefreshCw,
  Repeat2,
  Rows2,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  SquarePen,
  SquareTerminal,
  Tag,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

const LUCIDE_MAP: Record<string, LucideIcon> = {
  account_tree: Network,
  add: Plus,
  cloud: Cloud,
  cloud_download: CloudDownload,
  cloud_upload: CloudUpload,
  commit: GitCommitHorizontal,
  dock_to_left: PanelLeftClose,
  download_for_offline: ArrowDownToLine,
  folder_git: FolderGit2,
  unfold_less: ChevronsDownUp,
  unfold_more: ChevronsUpDown,
  label: Tag,
  merge: GitMerge,
  chevron_left: ChevronLeft,
  pull: ArrowDownToLine,
  push: ArrowUpFromLine,
  sync_alt: RefreshCcw,
  view_agenda: Rows2,
  warning: TriangleAlert,
  add_circle: CirclePlus,
  archive: Archive,
  arrow_back: ArrowLeft,
  arrow_forward: ArrowRight,
  arrow_upward: ArrowUp,
  attach_file: Paperclip,
  auto_awesome: Sparkles,
  bolt: Zap,
  bug_report: Bug,
  chat_bubble: MessageSquare,
  check: Check,
  check_circle: CircleCheck,
  chevron_right: ChevronRight,
  close: X,
  code: Code,
  compare_arrows: ArrowLeftRight,
  content_copy: Copy,
  create_new_folder: FolderPlus,
  delete: Trash2,
  delete_sweep: Eraser,
  description: FileText,
  difference: FileDiff,
  dock_to_right: PanelRight,
  done_all: CheckCheck,
  download: Download,
  edit: Pencil,
  edit_note: SquarePen,
  edit_square: SquarePen,
  error: CircleAlert,
  expand_less: ChevronUp,
  expand_more: ChevronDown,
  folder: Folder,
  folder_copy: FolderSymlink,
  folder_open: FolderOpen,
  folder_special: FolderHeart,
  fork_right: GitBranch,
  history: History,
  hub: Bot,
  info: Info,
  home: House,
  grid_view: LayoutGrid,
  keep: Pin,
  key: KeyRound,
  light_mode: Sun,
  dark_mode: Moon,
  layers: Layers,
  memory: MemoryStick,
  menu_open: PanelRight,
  more_horiz: Ellipsis,
  open_in_new: ArrowUpRight,
  progress_activity: LoaderCircle,
  rate_review: MessageSquareText,
  refresh: RefreshCw,
  remove: Minus,
  remove_done: CircleMinus,
  right_panel_close: PanelRightClose,
  save: Save,
  schedule: Clock,
  search: Search,
  settings: Settings,
  smart_toy: Bot,
  success: CircleCheck,
  data_object: Braces,
  html: FileCode2,
  image: ImageIcon,
  tag: Hash,
  tune: SlidersHorizontal,
  splitscreen_right: Columns2,
  stop: Square,
  swap_horiz: Repeat2,
  sync: RefreshCw,
  terminal: SquareTerminal,
  turn_left: CornerUpLeft,
  turn_right: CornerUpRight,
  undo: Undo2,
};

/**
 * Multica icon system: Lucide React line icons, 2px stroke, optical 16px default
 * (size-4), 14px (size-3.5) dense, 12px (size-3) micro. Keeps the Material-style
 * name API used across the app so every glyph stays a Lucide icon.
 */
export function Ms({
  name,
  className = "",
  filled = false,
  style,
  title,
}: {
  name: string;
  className?: string;
  filled?: boolean;
  style?: React.CSSProperties;
  title?: string;
}) {
  const Icon = LUCIDE_MAP[name] ?? Circle;
  const sizeMatch = className.match(/text-\[(\d+(?:\.\d+)?)px\]/);
  const size = sizeMatch ? Number(sizeMatch[1]) : 16;
  const cleaned = className.replace(/text-\[[\d.]+px\]/g, "").trim();
  const svg = (
    <Icon
      size={size}
      strokeWidth={2}
      className={`shrink-0 ${cleaned}`}
      style={style}
      fill={filled ? "currentColor" : "none"}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    />
  );
  return title ? (
    <span title={title} className="inline-flex shrink-0">
      {svg}
    </span>
  ) : (
    svg
  );
}

/**
 * Provider brand logos — authentic official marks:
 * OpenCode, Codex (OpenAI), Claude, Google Gemini, Cursor (Simple Icons / official brand assets),
 * Google Antigravity (official favicon mark) and Aider (official pixel wordmark).
 */
export function ProviderLogo({
  id,
  name,
  className = "w-3.5 h-3.5",
}: {
  id: string;
  name?: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  if (id === "opencode") {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M22 24H2V0h20zM17 4.8H7v14.4h10z" />
      </svg>
    );
  }
  if (id === "codex") {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.896zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
      </svg>
    );
  }
  if (id === "antigravity") {
    return (
      <img
        src="./provider-logos/antigravity.svg"
        alt={name ?? "Antigravity"}
        className={`${className} object-contain select-none`}
        draggable={false}
        aria-hidden="true"
      />
    );
  }
  if (id === "claude") {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          fill="#D97757"
          d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"
        />
      </svg>
    );
  }
  if (id === "gemini") {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={`gem-s-${uid}`} x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4796E3" />
            <stop offset="100%" stopColor="#8E75FF" />
          </linearGradient>
        </defs>
        <path
          d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81"
          fill={`url(#gem-s-${uid})`}
          transform="translate(1.2 1.2) scale(0.9)"
        />
      </svg>
    );
  }
  if (id === "aider") {
    return (
      <img
        src="./provider-logos/aider.png"
        alt={name ?? "Aider"}
        className={`${className} object-contain select-none`}
        draggable={false}
        aria-hidden="true"
      />
    );
  }
  if (id === "cursor") {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function StatusBadge({
  tone = "secondary",
  children,
  className = "",
}: {
  tone?: "secondary" | "success" | "warning" | "error" | "neutral";
  children: React.ReactNode;
  className?: string;
}) {
  const tones: Record<string, string> = {
    secondary: "bg-light-secondary-container text-light-on-secondary-container",
    success: "bg-success-container text-on-success-container",
    warning: "bg-warning-container text-on-warning-container",
    error: "bg-light-error-container text-light-on-error-container",
    neutral: "bg-light-surface-container text-light-on-surface-variant",
  };
  return <span className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${tones[tone]} ${className}`}>{children}</span>;
}
