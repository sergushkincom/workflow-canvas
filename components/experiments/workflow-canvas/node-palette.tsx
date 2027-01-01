"use client";

import { useDraggable } from "@dnd-kit/core";
import {
  AlignLeft,
  ChevronLeft,
  Clock,
  Database,
  Filter,
  History,
  Hourglass,
  Mail,
  MessageSquare,
  PenLine,
  Search,
  Send,
  Sparkles,
  Split,
  Ticket,
  Users,
  Webhook,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  NODE_GROUPS,
  NODE_TYPES,
  filterNodeTypes,
  groupNodeTypes,
  nodeTypePaletteLabel,
  type NodeTypeDef,
  type PaletteIconName,
} from "@/lib/experiments/workflow-canvas/node-types";
import { visibleRecentNodeTypes } from "@/lib/experiments/workflow-canvas/recent-nodes";
import {
  color,
  humanTint,
  tokenStyle,
  typeTint,
  type TypeTintKey,
} from "@/lib/experiments/workflow-canvas/tokens";

const PALETTE_ICON: Record<PaletteIconName, LucideIcon> = {
  AlignLeft,
  Clock,
  Database,
  Filter,
  History,
  Hourglass,
  Mail,
  MessageSquare,
  PenLine,
  Search,
  Send,
  Sparkles,
  Split,
  Ticket,
  Users,
  Webhook,
  Zap,
};

type NodePaletteProps = {
  notice: string | null;
  locked: boolean;
  recentTypes: readonly NodeTypeDef[];
  onAppend: (nodeTypeId: string) => void;
  /** On a phone the palette covers the canvas instead of taking a column. */
  sheet?: boolean;
  sheetOpen?: boolean;
  onSheetClose?: () => void;
};

function startsCollapsed(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia("(max-width: 899px)").matches;
}

export function NodePalette({
  notice,
  locked,
  recentTypes,
  onAppend,
  sheet = false,
  sheetOpen = false,
  onSheetClose,
}: NodePaletteProps) {
  const [collapsed, setCollapsed] = useState(() => startsCollapsed());
  const [query, setQuery] = useState("");
  const groups = groupNodeTypes(filterNodeTypes(NODE_TYPES, query));
  const recent = visibleRecentNodeTypes(recentTypes, query);
  const showRail = !sheet && collapsed;

  if (sheet && !sheetOpen) {
    return null;
  }

  const panel = (
    <aside
      data-node-palette=""
      aria-label="Node palette"
      className={cn(
        "flex h-full min-h-0 flex-col",
        sheet
          ? "absolute inset-y-0 left-0 z-40 w-[min(280px,calc(100%-2.5rem))] shadow-raised"
          : "shrink-0",
      )}
      style={{
        width: sheet ? undefined : showRail ? 44 : 280,
        background: color.surface,
        borderRight: `1px solid ${color.border}`,
      }}
    >
      {showRail ? (
        <div className="flex flex-col items-center gap-3 py-3">
          {NODE_GROUPS.map((group) => (
            <Tooltip key={group.id}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`Expand node palette, ${group.label}`}
                  className="focus-ring-icon flex size-6 items-center justify-center rounded-[6px] outline-none hover:bg-field"
                  style={{ color: color.muted }}
                  onClick={() => setCollapsed(false)}
                >
                  <PaletteGlyph name={group.icon} size={24} />
                </button>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                sideOffset={8}
                className="border-0 bg-ink px-2 py-1 text-[12px] text-surface"
              >
                {group.label}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      ) : (
        <>
          <div className="px-3 pt-3 pb-2">
            <div className="flex items-center justify-between gap-2">
              <h2
                className="text-[13px] font-semibold leading-tight"
                style={{ color: color.ink }}
              >
                Node palette
              </h2>
              <button
                type="button"
                aria-label="Collapse node palette"
                className="focus-ring-icon flex size-6 shrink-0 items-center justify-center rounded-[6px] outline-none hover:bg-field"
                style={{ color: color.faint }}
                onClick={() => (sheet ? onSheetClose?.() : setCollapsed(true))}
              >
                <ChevronLeft size={16} strokeWidth={1.75} aria-hidden />
              </button>
            </div>
            <p
              className="mt-1 text-[12px] leading-[1.4]"
              style={{ color: color.muted }}
            >
              Drag onto the flow, or click to add.
            </p>
          </div>
          <div className="px-3 pb-2">
            <div className="relative">
              <Search
                aria-hidden
                size={14}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
                style={{ color: color.faint }}
              />
              <input
                type="search"
                aria-label="Search node types"
                placeholder="Search nodes"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="focus-ring-field h-7 w-full rounded-[8px] pr-2.5 pl-8 text-[13px] leading-tight outline-none placeholder:text-ink-3"
                style={{
                  background: color.field,
                  color: color.ink,
                  border: `1px solid ${color.border}`,
                }}
              />
            </div>
          </div>
          {notice ? (
            <p
              role="status"
              className="px-3 pb-2 text-[13px] leading-[1.4]"
              style={{ color: color.muted }}
            >
              {notice}
            </p>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
            {groups.length === 0 && recent.length === 0 ? (
              <p
                role="status"
                className="px-1 text-[13px] leading-[1.4]"
                style={{ color: color.muted }}
              >
                No node matches that.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {recent.length > 0 ? (
                  <PaletteSection
                    label="Recent"
                    types={recent}
                    idPrefix="recent"
                    locked={locked}
                    onAppend={onAppend}
                  />
                ) : null}
                {groups.map((group) => (
                  <PaletteSection
                    key={group.id}
                    label={group.label}
                    types={group.types}
                    idPrefix="palette"
                    locked={locked}
                    onAppend={onAppend}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  );

  if (!sheet) {
    return panel;
  }

  return (
    <>
      <button
        type="button"
        aria-label="Close node palette"
        className="absolute inset-0 z-30"
        style={{
          background: "color-mix(in srgb, var(--ink) 28%, transparent)",
        }}
        onClick={onSheetClose}
      />
      {panel}
    </>
  );
}

function PaletteSection({
  label,
  types,
  idPrefix,
  locked,
  onAppend,
}: {
  label: string;
  types: readonly NodeTypeDef[];
  idPrefix: string;
  locked: boolean;
  onAppend: (nodeTypeId: string) => void;
}) {
  return (
    <section aria-label={label}>
      <h3
        className="text-[11px] font-medium leading-tight"
        style={{ color: color.muted, paddingBottom: 8 }}
      >
        {label}
      </h3>
      <ul className="flex flex-col gap-1.5 pt-1">
        {types.map((nodeType) => (
          <li key={nodeType.id}>
            <PaletteCard
              nodeType={nodeType}
              dragId={`${idPrefix}:${nodeType.id}`}
              locked={locked}
              onAppend={onAppend}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PaletteCard({
  nodeType,
  dragId,
  locked,
  onAppend,
}: {
  nodeType: NodeTypeDef;
  dragId: string;
  locked: boolean;
  onAppend: (nodeTypeId: string) => void;
}) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: dragId,
    data: { source: "palette", nodeTypeId: nodeType.id },
    disabled: locked,
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      className={cn(
        "focus-ring-icon group/card relative flex w-full items-center rounded-[12px] bg-surface text-left outline-none hover:bg-field",
        isDragging && "opacity-40",
      )}
      style={{
        gap: 10,
        padding: "10px 12px",
        border: `1px solid ${color.border}`,
      }}
      onClick={() => onAppend(nodeType.id)}
      {...listeners}
      {...attributes}
      aria-disabled={undefined}
    >
      <PaletteCardFace nodeType={nodeType} />
      <DragHandle visible={isDragging} />
    </button>
  );
}

export function PaletteCardPreview({ nodeType }: { nodeType: NodeTypeDef }) {
  return (
    <div
      className="group/card relative flex rotate-2 items-center rounded-[12px] bg-surface shadow-raised"
      style={{
        width: 256,
        gap: 10,
        padding: "10px 12px",
        border: `1px solid ${color.border}`,
        opacity: 1,
      }}
    >
      <PaletteCardFace nodeType={nodeType} />
      <DragHandle visible />
    </div>
  );
}

function PaletteCardFace({ nodeType }: { nodeType: NodeTypeDef }) {
  return (
    <>
      <PaletteIconTile icon={nodeType.icon} tintKey={nodeType.tint} />
      <span className="min-w-0 flex-1">
        <span
          className="block truncate text-[13px] font-medium leading-tight"
          style={{ color: color.ink }}
        >
          {nodeTypePaletteLabel(nodeType)}
        </span>
        <span
          className="mt-0.5 block truncate text-[12px] leading-[1.4]"
          style={{ color: color.muted }}
        >
          {nodeType.subtitle}
        </span>
      </span>
    </>
  );
}

function DragHandle({ visible = false }: { visible?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute top-1/2 right-0.5 -translate-y-1/2",
        visible
          ? "opacity-100"
          : "opacity-0 group-hover/card:opacity-100 group-focus/card:opacity-100 group-focus-visible/card:opacity-100",
      )}
      style={{ color: color.faint }}
    >
      <Handle />
    </span>
  );
}

export function PaletteIconTile({
  icon,
  asksHuman = false,
}: {
  icon: PaletteIconName;
  tintKey?: TypeTintKey;
  asksHuman?: boolean;
}) {
  const tint = asksHuman ? humanTint : typeTint.neutral;
  return (
    <span
      className="flex shrink-0 items-center justify-center"
      style={{
        width: tokenStyle.iconTile.size,
        height: tokenStyle.iconTile.size,
        borderRadius: tokenStyle.iconTile.radius,
        background: tint.tint,
        color: tint.ink,
      }}
    >
      <PaletteGlyph name={icon} />
    </span>
  );
}

function PaletteGlyph({
  name,
  size = tokenStyle.iconTile.icon,
}: {
  name: PaletteIconName;
  size?: number;
}) {
  const Icon = PALETTE_ICON[name];
  return (
    <Icon size={size} strokeWidth={tokenStyle.iconTile.stroke} aria-hidden />
  );
}

function Handle() {
  return (
    <svg
      width="10"
      height="14"
      viewBox="0 0 10 14"
      className="shrink-0"
      aria-hidden
    >
      {[2, 7, 12].flatMap((y) =>
        [2.2, 7.8].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.15" fill="currentColor" />
        )),
      )}
    </svg>
  );
}
