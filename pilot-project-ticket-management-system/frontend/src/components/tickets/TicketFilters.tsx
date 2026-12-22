"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { format, startOfMonth, startOfWeek, subDays } from "date-fns";
import { Calendar, Search, X } from "lucide-react";
import type { Department, Role } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type DatePreset = "ALL" | "TODAY" | "YESTERDAY" | "WEEK" | "MONTH" | "CUSTOM";

interface TicketFiltersProps {
  departments: Department[];
  earliestDate?: string | null;
  userRole: Role;
}

export function TicketFilters({
  departments,
  earliestDate,
  userRole,
}: TicketFiltersProps) {
  const isStaff = userRole !== "USER";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [searchText, setSearchText] = useState(
    searchParams.get("search") ?? ""
  );
  const status = searchParams.get("status") ?? "ALL";
  const priority = searchParams.get("priority") ?? "ALL";
  const departmentId = searchParams.get("departmentId") ?? "ALL";
  const urlFrom = searchParams.get("from") ?? "";
  const urlTo = searchParams.get("to") ?? "";

  const [datePreset, setDatePreset] = useState<DatePreset>(
    urlFrom || urlTo ? "CUSTOM" : "ALL"
  );

  // Sabse pehle ticket ki date aur aaj ki date (YYYY-MM-DD) — taaki 1800 jaisi invalid dates select na hon
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const minDateStr = earliestDate
    ? format(new Date(earliestDate), "yyyy-MM-dd")
    : undefined;

  const urlSearch = searchParams.get("search") ?? "";
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchText(urlSearch);
  }

  // Single param update helper
  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value || value === "ALL") {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.set("page", "1");
    router.push(`${pathname}?${params.toString()}`);
  }

  // Date range update helper (from & to ek saath URL me set karta hai)
  function applyDateRange(fromVal: string, toVal: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (fromVal) params.set("from", fromVal);
    else params.delete("from");

    if (toVal) params.set("to", toVal);
    else params.delete("to");

    params.set("page", "1");
    router.push(`${pathname}?${params.toString()}`);
  }

  function handlePresetChange(preset: DatePreset) {
    setDatePreset(preset);
    const now = new Date();
    if (preset === "ALL") {
      applyDateRange("", "");
    } else if (preset === "TODAY") {
      const d = format(now, "yyyy-MM-dd");
      applyDateRange(d, d);
    } else if (preset === "YESTERDAY") {
      const d = format(subDays(now, 1), "yyyy-MM-dd");
      applyDateRange(d, d);
    } else if (preset === "WEEK") {
      applyDateRange(format(startOfWeek(now, { weekStartsOn: 1 }), "yyyy-MM-dd"), todayStr);
    } else if (preset === "MONTH") {
      applyDateRange(format(startOfMonth(now), "yyyy-MM-dd"), todayStr);
    } else if (preset === "CUSTOM") {
      // Custom select karne par default range: earliest ticket date se aaj tak
      applyDateRange(urlFrom || minDateStr || todayStr, urlTo || todayStr);
    }
  }

  // Live debounced search (300ms)
  useEffect(() => {
    const trimmed = searchText.trim();
    const currentSearch = searchParams.get("search") ?? "";
    if (trimmed === currentSearch) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) {
        params.set("search", trimmed);
      } else {
        params.delete("search");
      }
      params.set("page", "1");
      router.push(`${pathname}?${params.toString()}`);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchText, pathname, router, searchParams]);

  const hasActiveFilters =
    status !== "ALL" ||
    priority !== "ALL" ||
    departmentId !== "ALL" ||
    searchParams.has("search") ||
    searchParams.has("from") ||
    searchParams.has("to");

  function clearAll() {
    setSearchText("");
    setDatePreset("ALL");
    router.push(pathname);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-56">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search title or description..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="h-8 pl-8 pr-7 text-xs"
          aria-label="Filter tickets by search"
        />
        {searchText && (
          <button
            type="button"
            onClick={() => setSearchText("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <Select value={status} onValueChange={(v) => updateParam("status", v)}>
        <SelectTrigger className="w-34 data-[size=default]:h-8 text-xs">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="ALL">All Statuses</SelectItem>
          <SelectItem value="OPEN">Open</SelectItem>
          <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
          <SelectItem value="WAITING_ON_CUSTOMER">Waiting</SelectItem>
          <SelectItem value="RESOLVED">Resolved</SelectItem>
          <SelectItem value="CLOSED">Closed</SelectItem>
        </SelectContent>
      </Select>

      {isStaff && (
        <Select
          value={priority}
          onValueChange={(v) => updateParam("priority", v)}
        >
          <SelectTrigger className="w-32 data-[size=default]:h-8 text-xs">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="ALL">All Priorities</SelectItem>
            <SelectItem value="LOW">Low</SelectItem>
            <SelectItem value="MEDIUM">Medium</SelectItem>
            <SelectItem value="HIGH">High</SelectItem>
            <SelectItem value="URGENT">Urgent</SelectItem>
          </SelectContent>
        </Select>
      )}

      <Select
        value={departmentId}
        onValueChange={(v) => updateParam("departmentId", v)}
      >
        <SelectTrigger className="w-40 data-[size=default]:h-8 text-xs">
          <SelectValue placeholder="Department" />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="ALL">All Departments</SelectItem>
          {departments.map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Date Range Filter */}
      <Select
        value={datePreset}
        onValueChange={(v) => handlePresetChange(v as DatePreset)}
      >
        <SelectTrigger className="w-36 data-[size=default]:h-8 text-xs">
          <Calendar className="mr-1 h-3.5 w-3.5 text-muted-foreground" />
          <SelectValue placeholder="Date Range" />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="ALL">All Time</SelectItem>
          <SelectItem value="TODAY">Today</SelectItem>
          <SelectItem value="YESTERDAY">Yesterday</SelectItem>
          <SelectItem value="WEEK">This Week</SelectItem>
          <SelectItem value="MONTH">This Month</SelectItem>
          <SelectItem value="CUSTOM">Custom Range</SelectItem>
        </SelectContent>
      </Select>

      {/* Custom Date Inputs clamped between earliest ticket date and today */}
      {datePreset === "CUSTOM" && (
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            value={urlFrom}
            min={minDateStr}
            max={urlTo || todayStr}
            onChange={(e) => applyDateRange(e.target.value, urlTo || todayStr)}
            className="h-8 w-34 text-xs"
            aria-label="From date"
            title={minDateStr ? `Earliest ticket: ${minDateStr}` : undefined}
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={urlTo}
            min={urlFrom || minDateStr}
            max={todayStr}
            onChange={(e) => applyDateRange(urlFrom || minDateStr || todayStr, e.target.value)}
            className="h-8 w-34 text-xs"
            aria-label="To date"
          />
        </div>
      )}

      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={clearAll}
          className="h-8 gap-1 px-2 text-xs"
        >
          <X className="h-3.5 w-3.5" />
          Clear
        </Button>
      )}
    </div>
  );
}
