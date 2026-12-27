import { For } from 'solid-js';
import { Dynamic } from '@solidjs/web';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  Bold,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  FileText,
  FlipHorizontal2,
  FlipVertical2,
  GripVertical,
  Image as LucideImage,
  Italic,
  Layers,
  LayoutGrid,
  List,
  ListOrdered,
  Maximize2,
  Merge,
  Moon,
  MousePointer2,
  PanelLeft,
  PenLine,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Strikethrough,
  Sun,
  Trash2,
  Type,
  Underline,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
  type IconNode,
} from 'lucide';

type IconProps = { class?: string; strokeWidth?: number };

function createLucideIcon(node: IconNode) {
  return function LucideIcon(props: IconProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width={props.strokeWidth ?? 2}
        stroke-linecap="round"
        stroke-linejoin="round"
        class={props.class ?? 'w-4 h-4 shrink-0'}
        aria-hidden="true"
      >
        <For each={node}>
          {([tag, attrs]) => <Dynamic component={tag} {...attrs} />}
        </For>
      </svg>
    );
  };
}

/** Marca autoral estilo caderno técnico (inspirada em designedtoscale.app) */
export function BrandLogo(props: { class?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 28 28"
      fill="none"
      class={props.class ?? 'w-7 h-7 shrink-0'}
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="4.5"
        width="16"
        height="19"
        rx="3"
        fill="var(--card)"
        stroke="var(--ink)"
        stroke-width="1.6"
      />
      <rect
        x="8.5"
        y="2.5"
        width="16"
        height="19"
        rx="3"
        fill="var(--green)"
        stroke="var(--ink)"
        stroke-width="1.6"
      />
      <path
        d="M12.5 8.5H20.5M12.5 12H18.5M12.5 15.5H16.5"
        stroke="var(--ink)"
        stroke-width="1.6"
        stroke-linecap="round"
      />
    </svg>
  );
}

export const IconFileText = createLucideIcon(FileText);
export const IconEdit = createLucideIcon(PenLine);
export const IconMerge = createLucideIcon(Merge);
export const IconSplit = createLucideIcon(Scissors);
export const IconGrid = createLucideIcon(LayoutGrid);
export const IconPen = createLucideIcon(PenTool);
export const IconUpload = createLucideIcon(Upload);
export const IconDownload = createLucideIcon(Download);
export const IconSun = createLucideIcon(Sun);
export const IconMoon = createLucideIcon(Moon);
export const IconRotateRight = createLucideIcon(RotateCw);
export const IconRotateLeft = createLucideIcon(RotateCcw);
export const IconTrash = createLucideIcon(Trash2);
export const IconArrowUp = createLucideIcon(ChevronUp);
export const IconArrowDown = createLucideIcon(ChevronDown);
export const IconArrowLeft = createLucideIcon(ChevronLeft);
export const IconArrowRight = createLucideIcon(ChevronRight);
export const IconPlus = createLucideIcon(Plus);
export const IconImage = createLucideIcon(LucideImage);
export const IconType = createLucideIcon(Type);
export const IconClose = createLucideIcon(X);
export const IconShield = createLucideIcon(ShieldCheck);
export const IconUndo = createLucideIcon(Undo2);
export const IconRedo = createLucideIcon(Redo2);
export const IconSearch = createLucideIcon(Search);
export const IconZoomIn = createLucideIcon(ZoomIn);
export const IconZoomOut = createLucideIcon(ZoomOut);
export const IconMaximize = createLucideIcon(Maximize2);
export const IconSliders = createLucideIcon(SlidersHorizontal);
export const IconBold = createLucideIcon(Bold);
export const IconItalic = createLucideIcon(Italic);
export const IconUnderline = createLucideIcon(Underline);
export const IconStrike = createLucideIcon(Strikethrough);
export const IconAlignLeft = createLucideIcon(AlignLeft);
export const IconAlignCenter = createLucideIcon(AlignCenter);
export const IconAlignRight = createLucideIcon(AlignRight);
export const IconAlignJustify = createLucideIcon(AlignJustify);
export const IconListBullet = createLucideIcon(List);
export const IconListNumber = createLucideIcon(ListOrdered);
export const IconCopy = createLucideIcon(Copy);
export const IconFlipH = createLucideIcon(FlipHorizontal2);
export const IconFlipV = createLucideIcon(FlipVertical2);
export const IconLayers = createLucideIcon(Layers);
export const IconGrip = createLucideIcon(GripVertical);
export const IconRefresh = createLucideIcon(RotateCcw);
export const IconCheck = createLucideIcon(Check);
export const IconCursor = createLucideIcon(MousePointer2);
export const IconSidebar = createLucideIcon(PanelLeft);
export const IconSparkles = createLucideIcon(Sparkles);
export const IconMoveRight = createLucideIcon(ArrowRight);
export const IconBack = createLucideIcon(ArrowLeft);
