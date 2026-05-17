// Phase C.2.1 — Canonical DataTable foundation
// Entity-agnostic list primitive. Driven only by rows + render callback + pagination state.
// Knows NOTHING about maids, clients, contracts, etc.
//
// Supports:
//   - controlled pagination (page / pageCount / onPageChange)
//   - selection mode (single + bulk select-all-on-page)
//   - loading skeleton, empty state, sticky toolbar
//   - row actions slot (via renderRow)
//   - responsive — caller controls row rendering, we just supply selection context
import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

export interface DataTableRowContext {
  selected: boolean;
  selectionMode: boolean;
  toggleSelect: () => void;
}

export interface DataTableProps<T> {
  rows: T[];
  getRowId: (row: T) => string;
  renderRow: (row: T, ctx: DataTableRowContext) => ReactNode;

  // Pagination (controlled)
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;

  // Async state
  isLoading?: boolean;
  isFetching?: boolean;

  // Selection
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onSelectAllOnPage?: () => void;
  onClearSelection?: () => void;

  // Slots
  toolbar?: ReactNode;        // bulk action buttons
  emptyState?: ReactNode;
  countLabel?: (info: { total: number; shown: number; page: number; pageCount: number }) => ReactNode;
}

export default function DataTable<T>({
  rows,
  getRowId,
  renderRow,
  page,
  pageCount,
  pageSize,
  total,
  onPageChange,
  isLoading,
  isFetching,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  onSelectAllOnPage,
  onClearSelection,
  toolbar,
  emptyState,
  countLabel,
}: DataTableProps<T>) {
  const allOnPageSelected =
    selectionMode && selectedIds && rows.length > 0 && rows.every((r) => selectedIds.has(getRowId(r)));

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: Math.min(8, pageSize) }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Sticky toolbar — count + pager + bulk actions */}
      <div className="sticky top-0 z-10 -mx-1 flex flex-col gap-2 bg-background/95 px-1 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/60 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {selectionMode && rows.length > 0 && (
            <div className="flex items-center gap-2">
              <Checkbox
                checked={!!allOnPageSelected}
                onCheckedChange={(c) => (c ? onSelectAllOnPage?.() : onClearSelection?.())}
              />
              <span className="text-xs text-muted-foreground">
                {selectedIds?.size ? `${selectedIds.size} selected` : "Select page"}
              </span>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            {countLabel
              ? countLabel({ total, shown: rows.length, page, pageCount })
              : `${total.toLocaleString()} results · page ${page + 1} of ${pageCount}`}
            {isFetching && <Loader2 className="ml-2 inline h-3 w-3 animate-spin" />}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {toolbar}
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => onPageChange(Math.max(0, page - 1))}
            >
              <ChevronLeft className="h-3 w-3" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= pageCount}
              onClick={() => onPageChange(page + 1)}
            >
              <ChevronRight className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {rows.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            {emptyState ?? <p className="text-muted-foreground">No results.</p>}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-1.5">
          {rows.map((row) => {
            const id = getRowId(row);
            const ctx: DataTableRowContext = {
              selected: !!selectedIds?.has(id),
              selectionMode,
              toggleSelect: () => onToggleSelect?.(id),
            };
            return <div key={id}>{renderRow(row, ctx)}</div>;
          })}
        </div>
      )}

      {/* Bottom pager (mirror) */}
      {pageCount > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft className="mr-1 h-3 w-3" /> Prev
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {page + 1} of {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            Next <ChevronRight className="ml-1 h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
}
