"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { motion } from "motion/react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { PlanChangeLink } from "./plan-change-link";
import { useMediaQuery } from "./use-media-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getNodeType } from "@/lib/experiments/workflow-canvas/node-types";
import {
  PREVIEW_LABEL,
  TEMPLATES,
  TEMPLATE_SORTS,
  categoryCounts,
  filterTemplates,
  templateAppOptions,
  templateHumanLine,
  templateHumanStops,
  templateMeta,
  templatePreview,
  templatePreviewAsks,
  type TemplateCategory,
  type TemplateSort,
  type WorkflowTemplate,
} from "@/lib/experiments/workflow-canvas/templates";
import {
  color,
  humanTint,
  stepTint,
} from "@/lib/experiments/workflow-canvas/tokens";
import {
  TEMPLATE_MORPH_SURFACE,
  TEMPLATE_MORPH_TRANSITION,
  morphStepLayoutId,
} from "@/lib/experiments/workflow-canvas/template-morph";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]";

type TemplatesModalProps = {
  open: boolean;
  morphHold?: boolean;
  /** Pixels the sidebar occupies. The scrim starts to the right of it. */
  sidebarWidth: number;
  onOpenChange: (open: boolean) => void;
  onUseTemplate: (template: WorkflowTemplate) => void;
  onStartBlank: () => void;
  onCloseAutoFocus: (event: Event) => void;
};

export function TemplatesModal({
  open,
  morphHold = false,
  sidebarWidth,
  onOpenChange,
  onUseTemplate,
  onStartBlank,
  onCloseAutoFocus,
}: TemplatesModalProps) {
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategory | "All">("All");
  const [nodeTypeId, setNodeTypeId] = useState("");
  const [sort, setSort] = useState<TemplateSort>("popular");
  const [pickedId, setPickedId] = useState(TEMPLATES[0]?.id ?? "");
  const [searchFocused, setSearchFocused] = useState(false);
  const phone = useMediaQuery("(max-width: 767px)");

  const results = useMemo(
    () =>
      filterTemplates(TEMPLATES, {
        query,
        category,
        nodeTypeId,
        sort,
      }),
    [query, category, nodeTypeId, sort],
  );
  const selectedId = results.some((template) => template.id === pickedId)
    ? pickedId
    : (results[0]?.id ?? "");
  const selected = results.find((template) => template.id === selectedId);
  const counts = useMemo(
    () => categoryCounts(TEMPLATES, { query, nodeTypeId }),
    [query, nodeTypeId],
  );
  const apps = useMemo(() => templateAppOptions(), []);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function confirmSelected() {
    if (!selected) {
      return;
    }
    onUseTemplate(selected);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-[color-mix(in_srgb,var(--ink)_28%,transparent)] [animation:none!important]"
        overlayStyle={{ left: sidebarWidth }}
        className="template-picker flex h-[min(720px,calc(100dvh-2rem))] max-w-none flex-col gap-0 overflow-hidden rounded-2xl border-0 p-0 shadow-none [animation:none!important] max-lg:h-[min(880px,calc(100dvh-2rem))] sm:max-w-none"
        style={{
          background: color.surface,
          animation: "none",
          opacity: 1,
          ["--sidebar-width" as string]: `${sidebarWidth}px`,
          ...(phone
            ? {
                top: 0,
                right: 0,
                bottom: "2rem",
                left: sidebarWidth,
                width: "auto",
                height: "auto",
                maxHeight: "none",
                translate: "none",
                transform: "none",
                borderRadius: 0,
              }
            : {
                left: `calc(50% + ${sidebarWidth / 2}px)`,
                width: `min(1120px, calc(100vw - ${sidebarWidth}px - 2rem))`,
              }),
          boxShadow:
            "0 2px 4px color-mix(in srgb, var(--ink) 4%, transparent), 0 24px 64px -12px color-mix(in srgb, var(--ink) 28%, transparent)",
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          searchRef.current?.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        onKeyDown={(event) => {
          if (
            event.key !== "Enter" ||
            event.altKey ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey
          ) {
            return;
          }
          const target = event.target;
          if (!(target instanceof HTMLElement)) {
            return;
          }
          if (target.closest("button, a, select, textarea")) {
            return;
          }
          if (target instanceof HTMLInputElement && target.type !== "radio") {
            return;
          }
          event.preventDefault();
          confirmSelected();
        }}
      >
        <div
          className="shrink-0 pt-4 pl-3 pr-14 sm:px-8 sm:pt-7"
          style={{ opacity: morphHold ? 0 : 1, transition: "opacity 160ms ease" }}
        >
          <DialogTitle className="text-[20px] leading-7 font-semibold tracking-[-0.015em] text-ink sm:text-[24px] sm:leading-8">
            Start with a template
          </DialogTitle>
          <DialogDescription className="mt-1 text-[14px] text-ink-2">
            Pick one and it opens in the editor, ready to change. Every step
            stays editable.
          </DialogDescription>
        </div>
        <button
          type="button"
          className={`absolute top-5 right-5 grid size-8 place-items-center rounded-[8px] hover:bg-[var(--field)] ${focusRing}`}
          aria-label="Close"
          style={{
            color: color.muted,
            opacity: morphHold ? 0 : 1,
            transition: "opacity 160ms ease",
          }}
          onClick={() => onOpenChange(false)}
        >
          <X size={16} strokeWidth={1.8} aria-hidden />
        </button>
        <div
          className="flex shrink-0 flex-wrap items-center gap-2 px-3 pt-3 sm:gap-2.5 sm:px-8 sm:pt-5"
          style={{ opacity: morphHold ? 0 : 1, transition: "opacity 160ms ease" }}
        >
          <div
            className="flex h-10 w-full min-w-0 flex-1 basis-full items-center gap-2.5 rounded-[8px] border px-3 lg:w-auto lg:min-w-[200px] lg:basis-auto"
            style={{
              borderColor: searchFocused ? "var(--accent)" : color.border,
              boxShadow: searchFocused
                ? "0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent)"
                : undefined,
            }}
          >
            <Search
              size={16}
              strokeWidth={1.8}
              aria-hidden
              style={{ color: color.faint }}
            />
            <label className="sr-only" htmlFor={searchId}>
              Search templates
            </label>
            <input
              id={searchId}
              ref={searchRef}
              type="search"
              value={query}
              placeholder="Search templates or apps"
              autoComplete="off"
              className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-3"
              style={{ color: color.ink }}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
            />
            {query ? null : (
              <kbd
                aria-hidden
                className="hidden rounded-[4px] border px-1.5 py-px text-[11px] font-medium md:inline"
                style={{
                  borderColor: color.border,
                  background: color.field,
                  color: color.muted,
                }}
              >
                /
              </kbd>
            )}
          </div>
          <FilterSelect
            label="Apps"
            value={nodeTypeId}
            onChange={setNodeTypeId}
          >
            <option value="">Any</option>
            {apps.map((app) => (
              <option key={app.id} value={app.id}>
                {app.label}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Sort"
            value={sort}
            onChange={(value) => setSort(value as TemplateSort)}
          >
            {TEMPLATE_SORTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </FilterSelect>
        </div>
        <div
          className="flex shrink-0 gap-2 overflow-x-auto border-b px-3 pt-2.5 pb-3 sm:flex-wrap sm:overflow-visible sm:px-8 sm:pt-3.5 sm:pb-4"
          style={{
            borderColor: color.border,
            opacity: morphHold ? 0 : 1,
            transition: "opacity 160ms ease",
          }}
          role="radiogroup"
          aria-label="Category"
        >
          {counts.map((item) => {
            const checked = category === item.id;
            return (
              <label
                key={item.id}
                className={cn(
                  "inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[color:var(--accent)]",
                )}
                style={{
                  borderColor: checked ? color.ink : color.border,
                  background: checked ? color.ink : color.surface,
                  color: checked ? color.surface : color.muted,
                }}
              >
                <input
                  type="radio"
                  name="template-category"
                  className="sr-only"
                  checked={checked}
                  aria-label={`${item.label}, ${item.count} templates`}
                  onChange={() => setCategory(item.id)}
                />
                <span aria-hidden>{item.label}</span>
                <span aria-hidden className="text-[11px] opacity-70">
                  {item.count}
                </span>
              </label>
            );
          })}
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-[18px] sm:px-8"
          style={{ background: "var(--page)" }}
        >
          <p className="sr-only" role="status">
            {results.length === 1
              ? "1 template"
              : `${results.length} templates`}
          </p>
          {results.length === 0 ? (
            <p className="px-1 text-[13px] leading-[1.4]" style={{ color: color.muted }}>
              No template matches that.
            </p>
          ) : (
            <div
              className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(240px,0.85fr)] lg:items-start"
              role="radiogroup"
              aria-label="Templates"
            >
              {selected ? (
                <FeaturedTemplate
                  template={selected}
                  morphHold={morphHold}
                  onSelect={() => setPickedId(selected.id)}
                  onOpen={() => onUseTemplate(selected)}
                />
              ) : null}
              <div className="flex min-w-0 flex-col gap-1.5">
                <p
                  className="px-1 text-[12px] font-medium"
                  style={{ color: color.muted }}
                >
                  Other templates
                </p>
                {results
                  .filter((template) => template.id !== selectedId)
                  .map((template) => (
                    <TemplateRow
                      key={template.id}
                      template={template}
                      faded={morphHold}
                      onSelect={() => setPickedId(template.id)}
                      onOpen={() => onUseTemplate(template)}
                    />
                  ))}
                {results.length === 1 ? (
                  <p
                    className="px-1 text-[13px] leading-[1.4]"
                    style={{ color: color.muted }}
                  >
                    This is the only match.
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>
        <div
          className="flex shrink-0 flex-wrap items-center gap-2 border-t px-3 py-3 sm:px-8 lg:h-[68px] lg:flex-nowrap"
          style={{
            borderColor: color.border,
            background: color.surface,
            opacity: morphHold ? 0 : 1,
            transition: "opacity 160ms ease",
          }}
        >
          <Button
            type="button"
            variant="ghost"
            className="h-[34px] shrink-0 rounded-[8px] px-3.5 text-[13px] font-medium text-ink-2"
            onClick={onStartBlank}
          >
            Start from scratch
          </Button>
          <PlanChangeLink />
          <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 sm:ml-auto sm:w-auto">
            <p
              className="min-w-0 text-[13px] sm:truncate"
              style={{ color: color.muted }}
            >
              Selected:{" "}
              <span className="font-semibold" style={{ color: color.ink }}>
                {selected?.name ?? "None"}
              </span>
            </p>
            <Button
              type="button"
              className="h-[34px] shrink-0 rounded-[8px] bg-[var(--accent)] px-3.5 text-[13px] font-medium text-[var(--surface)] hover:bg-[var(--accent-hover)]"
              disabled={!selected}
              onClick={confirmSelected}
            >
              Edit this template
              <kbd
                aria-hidden
                className="rounded-[4px] border px-1.5 py-px text-[11px] font-medium"
                style={{
                  borderColor:
                    "color-mix(in srgb, var(--surface) 30%, transparent)",
                  background:
                    "color-mix(in srgb, var(--surface) 15%, transparent)",
                  color: "var(--surface)",
                }}
              >
                ↵
              </kbd>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div
      className="relative flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[8px] border pr-8 pl-3 md:w-auto md:flex-none"
      style={{
        borderColor: focused ? "var(--accent)" : color.border,
        boxShadow: focused
          ? "0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent)"
          : undefined,
        background: color.surface,
      }}
    >
      <span aria-hidden className="text-[13px]" style={{ color: color.muted }}>
        {label}
      </span>
      <select
        aria-label={label}
        value={value}
        className={`h-full min-w-0 flex-1 appearance-none bg-transparent pr-1 text-[13px] font-medium outline-none ${focusRing}`}
        style={{ color: color.ink }}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {children}
      </select>
      <ChevronDown
        size={14}
        strokeWidth={2}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
        style={{ color: color.ink }}
      />
    </div>
  );
}

function FeaturedTemplate({
  template,
  morphHold,
  onSelect,
  onOpen,
}: {
  template: WorkflowTemplate;
  morphHold: boolean;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const summaryId = `${template.id}-summary`;
  const kinds = templatePreview(template);
  const asks = templatePreviewAsks(template);
  const stops = templateHumanStops(template);
  const Sheet = morphHold ? motion.label : "label";
  return (
    <Sheet
      data-template-card={template.id}
      layoutId={morphHold ? TEMPLATE_MORPH_SURFACE : undefined}
      transition={morphHold ? TEMPLATE_MORPH_TRANSITION : undefined}
      className="paper-sheet relative flex cursor-pointer flex-col gap-2.5 p-3 sm:gap-3 sm:p-5"
      onDoubleClick={onOpen}
    >
      <PaperFold />
      <input
        type="radio"
        name="workflow-template"
        className="sr-only"
        checked
        aria-label={template.name}
        aria-describedby={summaryId}
        onChange={onSelect}
      />
      <span id={summaryId} className="sr-only">
        {template.category}. {template.description} {template.exampleRequest}.{" "}
        {templateHumanLine(template)}. {templateMeta(template)}.
      </span>
      <span className="flex items-start justify-between gap-3 pr-6">
        <span className="min-w-0">
          <span
            className="text-[11px] font-medium tracking-[0.04em] uppercase"
            style={{ color: color.muted }}
          >
            {template.category}
          </span>
          <span
            data-template-title=""
            className="mt-1 block text-[16px] leading-5 font-semibold sm:text-[18px] sm:leading-6"
            style={{ color: color.ink }}
          >
            {template.name}
          </span>
        </span>
        <AppBadges ids={template.badges} />
      </span>
      <span
        className="line-clamp-1 text-[13px] leading-[18px] sm:line-clamp-2"
        style={{ color: color.muted }}
      >
        {template.description}
      </span>
      <span
        className="rounded-[8px] border px-3 py-2.5"
        style={{ borderColor: color.border, background: color.surface }}
      >
        <span
          className="block text-[11px] font-medium tracking-[0.04em] uppercase"
          style={{ color: color.faint }}
        >
          Example request
        </span>
        <span
          className="mt-1 block text-[12px]"
          style={{ color: color.muted }}
        >
          {template.exampleFrom}
        </span>
        <span
          className="mt-0.5 block text-[14px] leading-5 font-medium"
          style={{ color: color.ink }}
        >
          {template.exampleRequest}
        </span>
      </span>
      <span
        className="rounded-[8px] px-3 py-2.5"
        style={{ background: humanTint.tint, color: humanTint.ink }}
      >
        <span className="block text-[11px] font-medium tracking-[0.04em] uppercase">
          Where a person decides
        </span>
        <span className="mt-1 block text-[13px] leading-[18px] font-medium">
          {templateHumanLine(template)}
        </span>
        <span className="mt-1 hidden text-[12px] leading-[1.4] sm:block">
          {stops.map((stop) => `${stop.title}: ${stop.detail}`).join(" · ")}
        </span>
      </span>
      <FlowPreview kinds={kinds} asks={asks} morphHold={morphHold} />
      <span className="text-[12px]" style={{ color: color.faint }}>
        {templateMeta(template)}
      </span>
    </Sheet>
  );
}

function TemplateRow({
  template,
  faded,
  onSelect,
  onOpen,
}: {
  template: WorkflowTemplate;
  faded: boolean;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const summaryId = `${template.id}-summary`;
  return (
    <label
      className={cn(
        "flex cursor-pointer flex-col gap-0.5 rounded-[8px] border px-3 py-2.5",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[color:var(--accent)]",
      )}
      style={{
        background: color.surface,
        borderColor: color.border,
        opacity: faded ? 0 : 1,
        transition: "opacity 160ms ease",
      }}
      onDoubleClick={onOpen}
    >
      <input
        type="radio"
        name="workflow-template"
        className="sr-only"
        checked={false}
        aria-label={template.name}
        aria-describedby={summaryId}
        onChange={onSelect}
      />
      <span id={summaryId} className="sr-only">
        {template.category}. {template.description} {template.exampleRequest}.{" "}
        {templateHumanLine(template)}.
      </span>
      <span
        className="text-[13px] leading-5 font-semibold"
        style={{ color: color.ink }}
      >
        {template.name}
      </span>
      <span
        className="line-clamp-2 text-[12px] leading-[1.4]"
        style={{ color: color.muted }}
      >
        {template.exampleRequest}
      </span>
      <span className="text-[12px]" style={{ color: humanTint.ink }}>
        {templateHumanLine(template)}
      </span>
    </label>
  );
}

function FlowPreview({
  kinds,
  asks,
  morphHold = false,
}: {
  kinds: ReturnType<typeof templatePreview>;
  asks: boolean[];
  morphHold?: boolean;
}) {
  return (
    <span className="flex flex-wrap content-center items-center gap-1.5">
      {kinds.map((kind, index) => {
        const tint = stepTint(Boolean(asks[index]));
        return (
          <span key={`${kind}-${index}`} className="flex items-center gap-1.5">
            {index > 0 ? (
              <span
                className="h-[1.5px] w-3.5"
                style={{ background: "var(--line-strong)" }}
              />
            ) : null}
            <motion.span
              data-template-chip={index}
              layoutId={morphHold ? morphStepLayoutId(index) : undefined}
              transition={morphHold ? TEMPLATE_MORPH_TRANSITION : undefined}
              className="flex h-[26px] items-center rounded-[6px] px-2 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap uppercase shrink-0"
              style={{
                background: tint.tint,
                color: tint.ink,
                borderRadius: 6,
              }}
            >
              {PREVIEW_LABEL[kind]}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

function AppBadges({ ids }: { ids: string[] }) {
  return (
    <span className="flex">
      {ids.slice(0, 3).map((id, index) => {
        const definition = getNodeType(id);
        const letter = (definition?.title ?? "?").slice(0, 1).toUpperCase();
        return (
          <span
            key={id}
            className="grid size-5 place-items-center rounded-[6px] border-2 text-[11px] leading-none font-bold"
            style={{
              background: color.field,
              color: color.muted,
              borderColor: color.surface,
              marginLeft: index === 0 ? 0 : -4,
            }}
          >
            {letter}
          </span>
        );
      })}
    </span>
  );
}

function PaperFold() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 right-0"
      width="36"
      height="36"
      viewBox="0 0 36 36"
    >
      <path d="M0 0h36v36L0 0z" fill="var(--page)" />
      <path
        d="M0 0l36 36"
        fill="none"
        stroke="#D6D3D1"
        strokeWidth="1"
      />
      <path d="M1 1h34L18 16 1 1z" fill="#E7E2DA" />
      <path
        d="M1 1h34"
        fill="none"
        stroke="#E7E5E4"
        strokeWidth="1"
      />
    </svg>
  );
}
