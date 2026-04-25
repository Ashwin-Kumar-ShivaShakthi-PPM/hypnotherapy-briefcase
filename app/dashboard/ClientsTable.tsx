"use client";

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  ReactNode,
} from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

type Enriched = NonNullable<
  FunctionReturnType<typeof api.clients.listForPractitioner>
>[number];

type ColumnKey =
  | "name"
  | "email"
  | "presentingIssue"
  | "lastSessionAt"
  | "nextScheduledAt"
  | "status";

type SortDir = "asc" | "desc";
type SortState = { key: ColumnKey; dir: SortDir } | null;

type FilterState = {
  name: string;
  email: string;
  presentingIssue: string;
  lastSessionAfter: string; // YYYY-MM-DD
  lastSessionBefore: string;
  nextSessionAfter: string;
  nextSessionBefore: string;
  status: Set<"active" | "inactive">;
};

const EMPTY_FILTERS: FilterState = {
  name: "",
  email: "",
  presentingIssue: "",
  lastSessionAfter: "",
  lastSessionBefore: "",
  nextSessionAfter: "",
  nextSessionBefore: "",
  status: new Set(),
};

const PAGE_SIZE = 25;

function useDebounce<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

function formatDate(t: number | null | undefined): string {
  if (!t) return "—";
  return new Date(t).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function dateInputToTs(s: string): number | null {
  if (!s) return null;
  const d = new Date(s + "T00:00:00");
  return isNaN(d.getTime()) ? null : d.getTime();
}

function dayEndTs(s: string): number | null {
  const t = dateInputToTs(s);
  if (t === null) return null;
  return t + 86_400_000 - 1;
}

function highlightMatch(haystack: string, needle: string): ReactNode {
  if (!needle) return haystack;
  const idx = haystack.toLowerCase().indexOf(needle.toLowerCase());
  if (idx < 0) return haystack;
  return (
    <>
      {haystack.slice(0, idx)}
      <span className="font-semibold text-ink">
        {haystack.slice(idx, idx + needle.length)}
      </span>
      {haystack.slice(idx + needle.length)}
    </>
  );
}

export function ClientsTable({
  clients,
  onRowClick,
  onEditClient,
  onDeleteClient,
}: {
  clients: Enriched[];
  onRowClick: (clientId: Id<"clients">) => void;
  onEditClient: (clientId: Id<"clients">) => void;
  onDeleteClient: (clientId: Id<"clients">) => void;
}) {
  const [globalSearchInput, setGlobalSearchInput] = useState("");
  const globalSearch = useDebounce(globalSearchInput, 150);
  const [filtersInput, setFiltersInput] = useState<FilterState>(EMPTY_FILTERS);
  const filters = useDebounce(filtersInput, 150);
  const [sort, setSort] = useState<SortState>(null);
  const [openDropdown, setOpenDropdown] = useState<ColumnKey | null>(null);
  const [openActions, setOpenActions] = useState<Id<"clients"> | null>(null);
  const [page, setPage] = useState(0);

  // Reset to page 0 whenever filtering or sorting changes.
  useEffect(() => {
    setPage(0);
  }, [globalSearch, filters, sort]);

  const filtered = useMemo(() => {
    const gs = globalSearch.trim().toLowerCase();
    const lsAfter = dateInputToTs(filters.lastSessionAfter);
    const lsBefore = dayEndTs(filters.lastSessionBefore);
    const nsAfter = dateInputToTs(filters.nextSessionAfter);
    const nsBefore = dayEndTs(filters.nextSessionBefore);

    return clients.filter((c) => {
      if (gs) {
        const haystack = (
          c.name +
          " " +
          c.email +
          " " +
          c.presentingIssue
        ).toLowerCase();
        if (!haystack.includes(gs)) return false;
      }
      if (
        filters.name &&
        !c.name.toLowerCase().includes(filters.name.toLowerCase())
      )
        return false;
      if (
        filters.email &&
        !c.email.toLowerCase().includes(filters.email.toLowerCase())
      )
        return false;
      if (
        filters.presentingIssue &&
        !c.presentingIssue
          .toLowerCase()
          .includes(filters.presentingIssue.toLowerCase())
      )
        return false;
      if (lsAfter !== null) {
        if (c.lastSessionAt === null || c.lastSessionAt < lsAfter) return false;
      }
      if (lsBefore !== null) {
        if (c.lastSessionAt === null || c.lastSessionAt > lsBefore) return false;
      }
      if (nsAfter !== null) {
        if (c.nextScheduledAt === null || c.nextScheduledAt < nsAfter)
          return false;
      }
      if (nsBefore !== null) {
        if (c.nextScheduledAt === null || c.nextScheduledAt > nsBefore)
          return false;
      }
      if (filters.status.size > 0 && !filters.status.has(c.status))
        return false;
      return true;
    });
  }, [clients, globalSearch, filters]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const arr = [...filtered];
    arr.sort((a, b) => {
      const dir = sort.dir === "asc" ? 1 : -1;
      let av: string | number;
      let bv: string | number;
      switch (sort.key) {
        case "name":
          av = a.name.toLowerCase();
          bv = b.name.toLowerCase();
          break;
        case "email":
          av = a.email.toLowerCase();
          bv = b.email.toLowerCase();
          break;
        case "presentingIssue":
          av = a.presentingIssue.toLowerCase();
          bv = b.presentingIssue.toLowerCase();
          break;
        case "lastSessionAt":
          av = a.lastSessionAt ?? Number.NEGATIVE_INFINITY;
          bv = b.lastSessionAt ?? Number.NEGATIVE_INFINITY;
          break;
        case "nextScheduledAt":
          av = a.nextScheduledAt ?? Number.POSITIVE_INFINITY;
          bv = b.nextScheduledAt ?? Number.POSITIVE_INFINITY;
          break;
        case "status":
          av = a.status;
          bv = b.status;
          break;
      }
      if (av < bv) return -dir;
      if (av > bv) return dir;
      return 0;
    });
    return arr;
  }, [filtered, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const paged = sorted.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const hasActiveFilters =
    !!globalSearch ||
    !!filters.name ||
    !!filters.email ||
    !!filters.presentingIssue ||
    !!filters.lastSessionAfter ||
    !!filters.lastSessionBefore ||
    !!filters.nextSessionAfter ||
    !!filters.nextSessionBefore ||
    filters.status.size > 0 ||
    sort !== null;

  const clearAll = () => {
    setGlobalSearchInput("");
    setFiltersInput(EMPTY_FILTERS);
    setSort(null);
  };

  // Column-specific helpers ------------------------------------------------

  const setColumnFilter = useCallback(
    (col: ColumnKey, patch: Partial<FilterState>) => {
      setFiltersInput((f) => ({ ...f, ...patch }));
    },
    []
  );

  const columnHasFilter = (col: ColumnKey): boolean => {
    switch (col) {
      case "name":
        return !!filters.name;
      case "email":
        return !!filters.email;
      case "presentingIssue":
        return !!filters.presentingIssue;
      case "lastSessionAt":
        return !!filters.lastSessionAfter || !!filters.lastSessionBefore;
      case "nextScheduledAt":
        return !!filters.nextSessionAfter || !!filters.nextSessionBefore;
      case "status":
        return filters.status.size > 0;
    }
  };

  const columnSortGlyph = (col: ColumnKey): string =>
    sort?.key === col ? (sort.dir === "asc" ? "▲" : "▼") : "";

  // ----------------------------------------------------------------------

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          value={globalSearchInput}
          onChange={(e) => setGlobalSearchInput(e.target.value)}
          placeholder="Search clients..."
          aria-label="Search clients"
          className="h-11 px-4 bg-paper-card border border-rule rounded-none text-[15px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-teal flex-1 max-w-md"
        />
        {hasActiveFilters && (
          <button
            onClick={clearAll}
            className="text-[13px] text-teal hover:text-teal-deep underline underline-offset-4"
          >
            Clear all filters
          </button>
        )}
        <span className="ml-auto text-[12px] text-ink-faint">
          {sorted.length}{" "}
          {sorted.length === 1 ? "client" : "clients"}
          {hasActiveFilters && ` of ${clients.length}`}
        </span>
      </div>

      {/* Empty state — zero clients at all */}
      {clients.length === 0 ? null : sorted.length === 0 ? (
        <div className="border border-rule bg-paper-card px-6 py-12 text-center">
          <p className="font-display text-[22px] text-ink">
            No clients match your filters.
          </p>
          <button
            onClick={clearAll}
            className="mt-4 text-[14px] text-teal hover:text-teal-deep underline underline-offset-4"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="border border-rule bg-paper-card overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b border-rule bg-paper-edge">
                <ColumnHeader
                  colKey="name"
                  label="Name"
                  glyph={columnSortGlyph("name")}
                  hasFilter={columnHasFilter("name")}
                  isOpen={openDropdown === "name"}
                  onToggle={() =>
                    setOpenDropdown((d) => (d === "name" ? null : "name"))
                  }
                >
                  <ColumnMenu
                    sortKey="name"
                    currentSort={sort}
                    onSort={(s) => {
                      setSort(s);
                      setOpenDropdown(null);
                    }}
                  >
                    <TextFilterBody
                      value={filtersInput.name}
                      onChange={(v) => setColumnFilter("name", { name: v })}
                      suggestions={uniqueValues(clients, (c) => c.name).filter(
                        (v) =>
                          v
                            .toLowerCase()
                            .includes(filtersInput.name.toLowerCase())
                      )}
                      onSelect={(v) => {
                        setColumnFilter("name", { name: v });
                        setOpenDropdown(null);
                      }}
                      placeholder="Filter by name…"
                    />
                  </ColumnMenu>
                </ColumnHeader>
                <ColumnHeader
                  colKey="email"
                  label="Email"
                  glyph={columnSortGlyph("email")}
                  hasFilter={columnHasFilter("email")}
                  isOpen={openDropdown === "email"}
                  onToggle={() =>
                    setOpenDropdown((d) => (d === "email" ? null : "email"))
                  }
                >
                  <ColumnMenu
                    sortKey="email"
                    currentSort={sort}
                    onSort={(s) => {
                      setSort(s);
                      setOpenDropdown(null);
                    }}
                  >
                    <TextFilterBody
                      value={filtersInput.email}
                      onChange={(v) => setColumnFilter("email", { email: v })}
                      suggestions={uniqueValues(clients, (c) => c.email).filter(
                        (v) =>
                          v
                            .toLowerCase()
                            .includes(filtersInput.email.toLowerCase())
                      )}
                      onSelect={(v) => {
                        setColumnFilter("email", { email: v });
                        setOpenDropdown(null);
                      }}
                      placeholder="Filter by email…"
                    />
                  </ColumnMenu>
                </ColumnHeader>
                <ColumnHeader
                  colKey="presentingIssue"
                  label="Presenting Issue"
                  glyph={columnSortGlyph("presentingIssue")}
                  hasFilter={columnHasFilter("presentingIssue")}
                  isOpen={openDropdown === "presentingIssue"}
                  onToggle={() =>
                    setOpenDropdown((d) =>
                      d === "presentingIssue" ? null : "presentingIssue"
                    )
                  }
                >
                  <ColumnMenu
                    sortKey="presentingIssue"
                    currentSort={sort}
                    onSort={(s) => {
                      setSort(s);
                      setOpenDropdown(null);
                    }}
                  >
                    <TextFilterBody
                      value={filtersInput.presentingIssue}
                      onChange={(v) =>
                        setColumnFilter("presentingIssue", {
                          presentingIssue: v,
                        })
                      }
                      suggestions={uniqueValues(
                        clients,
                        (c) => c.presentingIssue
                      ).filter((v) =>
                        v
                          .toLowerCase()
                          .includes(filtersInput.presentingIssue.toLowerCase())
                      )}
                      onSelect={(v) => {
                        setColumnFilter("presentingIssue", {
                          presentingIssue: v,
                        });
                        setOpenDropdown(null);
                      }}
                      placeholder="Filter by issue…"
                    />
                  </ColumnMenu>
                </ColumnHeader>
                <ColumnHeader
                  colKey="lastSessionAt"
                  label="Last Session"
                  glyph={columnSortGlyph("lastSessionAt")}
                  hasFilter={columnHasFilter("lastSessionAt")}
                  isOpen={openDropdown === "lastSessionAt"}
                  onToggle={() =>
                    setOpenDropdown((d) =>
                      d === "lastSessionAt" ? null : "lastSessionAt"
                    )
                  }
                >
                  <ColumnMenu
                    sortKey="lastSessionAt"
                    currentSort={sort}
                    onSort={(s) => {
                      setSort(s);
                      setOpenDropdown(null);
                    }}
                  >
                    <DateFilterBody
                      after={filtersInput.lastSessionAfter}
                      before={filtersInput.lastSessionBefore}
                      onAfter={(v) =>
                        setColumnFilter("lastSessionAt", {
                          lastSessionAfter: v,
                        })
                      }
                      onBefore={(v) =>
                        setColumnFilter("lastSessionAt", {
                          lastSessionBefore: v,
                        })
                      }
                    />
                  </ColumnMenu>
                </ColumnHeader>
                <ColumnHeader
                  colKey="nextScheduledAt"
                  label="Next Session"
                  glyph={columnSortGlyph("nextScheduledAt")}
                  hasFilter={columnHasFilter("nextScheduledAt")}
                  isOpen={openDropdown === "nextScheduledAt"}
                  onToggle={() =>
                    setOpenDropdown((d) =>
                      d === "nextScheduledAt" ? null : "nextScheduledAt"
                    )
                  }
                >
                  <ColumnMenu
                    sortKey="nextScheduledAt"
                    currentSort={sort}
                    onSort={(s) => {
                      setSort(s);
                      setOpenDropdown(null);
                    }}
                  >
                    <DateFilterBody
                      after={filtersInput.nextSessionAfter}
                      before={filtersInput.nextSessionBefore}
                      onAfter={(v) =>
                        setColumnFilter("nextScheduledAt", {
                          nextSessionAfter: v,
                        })
                      }
                      onBefore={(v) =>
                        setColumnFilter("nextScheduledAt", {
                          nextSessionBefore: v,
                        })
                      }
                    />
                  </ColumnMenu>
                </ColumnHeader>
                <ColumnHeader
                  colKey="status"
                  label="Status"
                  glyph={columnSortGlyph("status")}
                  hasFilter={columnHasFilter("status")}
                  isOpen={openDropdown === "status"}
                  onToggle={() =>
                    setOpenDropdown((d) => (d === "status" ? null : "status"))
                  }
                >
                  <ColumnMenu
                    sortKey="status"
                    currentSort={sort}
                    onSort={(s) => {
                      setSort(s);
                      setOpenDropdown(null);
                    }}
                  >
                    <StatusFilterBody
                      selected={filtersInput.status}
                      onToggle={(s) => {
                        setFiltersInput((f) => {
                          const next = new Set(f.status);
                          if (next.has(s)) next.delete(s);
                          else next.add(s);
                          return { ...f, status: next };
                        });
                      }}
                    />
                  </ColumnMenu>
                </ColumnHeader>
                <th className="px-4 py-3 text-right text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.map((c) => (
                <tr
                  key={c._id}
                  onClick={() => onRowClick(c._id)}
                  className="border-b border-rule last:border-b-0 hover:bg-teal-soft/40 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3 text-ink font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{c.email}</td>
                  <td className="px-4 py-3 text-ink-muted max-w-[260px] truncate">
                    {c.presentingIssue || "—"}
                  </td>
                  <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                    {formatDate(c.lastSessionAt)}
                  </td>
                  <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                    {formatDate(c.nextScheduledAt)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={c.status} />
                  </td>
                  <td
                    className="px-4 py-3 text-right relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <RowActions
                      isOpen={openActions === c._id}
                      onToggle={() =>
                        setOpenActions((id) =>
                          id === c._id ? null : c._id
                        )
                      }
                      onView={() => {
                        setOpenActions(null);
                        onRowClick(c._id);
                      }}
                      onEdit={() => {
                        setOpenActions(null);
                        onEditClient(c._id);
                      }}
                      onDelete={() => {
                        setOpenActions(null);
                        onDeleteClient(c._id);
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {sorted.length > PAGE_SIZE && (
        <div className="flex items-center justify-end gap-3 mt-4 text-[13px]">
          <span className="text-ink-muted">
            Page {safePage + 1} of {totalPages}
          </span>
          <button
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="border border-rule px-3 h-9 text-ink hover:border-teal disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Prev
          </button>
          <button
            disabled={safePage >= totalPages - 1}
            onClick={() =>
              setPage((p) => Math.min(totalPages - 1, p + 1))
            }
            className="border border-rule px-3 h-9 text-ink hover:border-teal disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

// --- Subcomponents -----------------------------------------------------

function uniqueValues(
  rows: Enriched[],
  pick: (r: Enriched) => string
): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    const v = pick(r).trim();
    if (v) set.add(v);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function ColumnHeader({
  colKey,
  label,
  glyph,
  hasFilter,
  isOpen,
  onToggle,
  children,
}: {
  colKey: ColumnKey;
  label: string;
  glyph: string;
  hasFilter: boolean;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLTableCellElement>(null);

  // Close on outside click.
  useEffect(() => {
    if (!isOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onToggle();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onToggle();
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onToggle]);

  return (
    <th
      ref={ref}
      className="text-left text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted relative"
    >
      <button
        onClick={onToggle}
        className="px-4 py-3 flex items-center gap-2 hover:text-ink transition-colors w-full text-left"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        data-column={colKey}
      >
        <span>{label}</span>
        {glyph && <span className="text-teal">{glyph}</span>}
        {hasFilter && (
          <span
            aria-label="filter active"
            className="inline-block w-1.5 h-1.5 rounded-full bg-teal"
          />
        )}
        <span className="ml-auto text-ink-faint text-[10px]">▾</span>
      </button>
      {isOpen && (
        <div className="absolute z-30 left-2 top-full mt-1 min-w-[260px] bg-paper border border-rule shadow-card normal-case tracking-normal text-[14px] font-normal text-ink">
          {children}
        </div>
      )}
    </th>
  );
}

function ColumnMenu({
  sortKey,
  currentSort,
  onSort,
  children,
}: {
  sortKey: ColumnKey;
  currentSort: SortState;
  onSort: (s: SortState) => void;
  children: ReactNode;
}) {
  const isActive = currentSort?.key === sortKey;
  return (
    <div className="p-3">
      <div className="flex flex-col gap-1 pb-2 border-b border-rule">
        <button
          onClick={() => onSort({ key: sortKey, dir: "asc" })}
          className={`text-left px-2 py-1.5 hover:bg-teal-soft/60 ${
            isActive && currentSort?.dir === "asc"
              ? "text-teal-deep font-medium"
              : "text-ink-muted"
          }`}
        >
          ▲ Sort ascending
        </button>
        <button
          onClick={() => onSort({ key: sortKey, dir: "desc" })}
          className={`text-left px-2 py-1.5 hover:bg-teal-soft/60 ${
            isActive && currentSort?.dir === "desc"
              ? "text-teal-deep font-medium"
              : "text-ink-muted"
          }`}
        >
          ▼ Sort descending
        </button>
        {isActive && (
          <button
            onClick={() => onSort(null)}
            className="text-left px-2 py-1.5 text-ink-faint hover:text-ink hover:bg-paper-edge"
          >
            Clear sort
          </button>
        )}
      </div>
      <div className="pt-3">{children}</div>
    </div>
  );
}

function TextFilterBody({
  value,
  onChange,
  suggestions,
  onSelect,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  onSelect: (v: string) => void;
  placeholder: string;
}) {
  const [highlight, setHighlight] = useState(0);
  const visible = suggestions.slice(0, 10);
  const overflow = suggestions.length - visible.length;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHighlight(0);
    inputRef.current?.focus();
  }, [value]);

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-9 px-3 bg-paper-card border border-rule text-[14px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-teal"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlight((h) => Math.min(visible.length - 1, h + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlight((h) => Math.max(0, h - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (visible[highlight]) onSelect(visible[highlight]);
          }
        }}
      />
      {value && visible.length > 0 && (
        <ul className="border border-rule max-h-60 overflow-y-auto bg-paper-card">
          {visible.map((s, i) => (
            <li
              key={s}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(s);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={`px-3 py-1.5 cursor-pointer text-[13px] ${
                i === highlight
                  ? "bg-teal-soft/70 text-ink"
                  : "text-ink-muted hover:bg-paper-edge"
              }`}
            >
              {highlightMatch(s, value)}
            </li>
          ))}
          {overflow > 0 && (
            <li
              className="px-3 py-1.5 text-[12px] text-ink-faint italic border-t border-rule cursor-default"
              aria-disabled
            >
              …and {overflow} more — refine your search
            </li>
          )}
        </ul>
      )}
      {value && (
        <button
          onClick={() => onChange("")}
          className="text-[12px] text-teal hover:text-teal-deep underline underline-offset-4"
        >
          Clear filter
        </button>
      )}
    </div>
  );
}

function DateFilterBody({
  after,
  before,
  onAfter,
  onBefore,
}: {
  after: string;
  before: string;
  onAfter: (v: string) => void;
  onBefore: (v: string) => void;
}) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="block text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted mb-1">
          After
        </span>
        <input
          type="date"
          value={after}
          onChange={(e) => onAfter(e.target.value)}
          className="w-full h-9 px-3 bg-paper-card border border-rule text-[14px] text-ink focus:outline-none focus:border-teal"
        />
      </label>
      <label className="block">
        <span className="block text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted mb-1">
          Before
        </span>
        <input
          type="date"
          value={before}
          onChange={(e) => onBefore(e.target.value)}
          className="w-full h-9 px-3 bg-paper-card border border-rule text-[14px] text-ink focus:outline-none focus:border-teal"
        />
      </label>
      {(after || before) && (
        <button
          onClick={() => {
            onAfter("");
            onBefore("");
          }}
          className="text-[12px] text-teal hover:text-teal-deep underline underline-offset-4"
        >
          Clear filter
        </button>
      )}
    </div>
  );
}

function StatusFilterBody({
  selected,
  onToggle,
}: {
  selected: Set<"active" | "inactive">;
  onToggle: (s: "active" | "inactive") => void;
}) {
  const opts: ("active" | "inactive")[] = ["active", "inactive"];
  return (
    <div className="flex flex-col gap-2">
      {opts.map((s) => (
        <label
          key={s}
          className="flex items-center gap-2 text-[13px] text-ink-muted cursor-pointer"
        >
          <input
            type="checkbox"
            checked={selected.has(s)}
            onChange={() => onToggle(s)}
            className="accent-[var(--teal)]"
          />
          <span className="capitalize">{s}</span>
        </label>
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: "active" | "inactive" }) {
  return status === "active" ? (
    <span className="inline-block px-2 py-[2px] border border-teal bg-teal-soft/50 text-teal-deep text-[11px] tracking-[0.12em] font-semibold uppercase">
      Active
    </span>
  ) : (
    <span className="inline-block px-2 py-[2px] border border-rule text-ink-muted text-[11px] tracking-[0.12em] font-semibold uppercase">
      Inactive
    </span>
  );
}

function RowActions({
  isOpen,
  onToggle,
  onView,
  onEdit,
  onDelete,
}: {
  isOpen: boolean;
  onToggle: () => void;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onToggle();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onToggle();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onToggle]);

  return (
    <div ref={ref} className="inline-block relative">
      <button
        onClick={onToggle}
        aria-label="Row actions"
        className="w-8 h-8 inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-paper-edge"
      >
        <span className="text-[18px] leading-none">⋯</span>
      </button>
      {isOpen && (
        <div className="absolute z-30 right-0 top-full mt-1 min-w-[140px] bg-paper border border-rule shadow-card text-left">
          <button
            onClick={onView}
            className="block w-full text-left px-4 py-2 text-[14px] text-ink hover:bg-teal-soft/60"
          >
            View
          </button>
          <button
            onClick={onEdit}
            className="block w-full text-left px-4 py-2 text-[14px] text-ink hover:bg-teal-soft/60"
          >
            Edit
          </button>
          <button
            onClick={onDelete}
            className="block w-full text-left px-4 py-2 text-[14px]"
            style={{ color: "var(--red)" }}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
