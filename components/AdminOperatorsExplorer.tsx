"use client";

import type { ReactElement } from "react";
import { useMemo, useState } from "react";
import { formatSubscriptionStatusLabel } from "@/lib/admin-format";

export type OperatorRow = {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly createdAt: Date;
  readonly zoneCount: number;
  readonly subscriptionPlan: string | null;
  readonly subscriptionStatus: string | null;
  readonly currentPeriodEnd: Date | null;
};

type StatusFilter = "ALL" | "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELED";

const STATUS_FILTERS: readonly { readonly value: StatusFilter; readonly label: string }[] = [
  { value: "ALL", label: "Tous" },
  { value: "ACTIVE", label: "Actifs" },
  { value: "TRIALING", label: "En essai" },
  { value: "PAST_DUE", label: "En retard" },
  { value: "CANCELED", label: "Annulés" },
];

// NOTE: couleur d'accent par statut, sur fond sombre — teintée différemment
// du thème clair utilisé dans le reste de l'app (rules.md #4, cohérence de
// palette avec le canevas de cette page).
const STATUS_DOT_CLASSES: Record<string, string> = {
  ACTIVE: "bg-teal-400",
  TRIALING: "bg-amber-400",
  PAST_DUE: "bg-rose-400",
  CANCELED: "bg-white/30",
};

type AdminOperatorsExplorerProps = {
  readonly operators: readonly OperatorRow[];
};

export function AdminOperatorsExplorer({ operators }: AdminOperatorsExplorerProps): ReactElement {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return operators.filter((operator) => {
      const matchesQuery =
        normalizedQuery === "" ||
        operator.name.toLowerCase().includes(normalizedQuery) ||
        operator.email.toLowerCase().includes(normalizedQuery);
      const matchesStatus =
        statusFilter === "ALL" || operator.subscriptionStatus === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [operators, query, statusFilter]);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-xs">
          <span className="sr-only">Rechercher un exploitant</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un nom ou un email"
            className="w-full rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-teal-300 focus:outline-none"
          />
        </label>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par statut">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
              aria-pressed={statusFilter === filter.value}
              className={`rounded-full px-3 py-1 text-sm transition-colors ${
                statusFilter === filter.value
                  ? "bg-teal-400 text-teal-950"
                  : "bg-white/5 text-white/60 hover:bg-white/10"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 text-sm text-white/40">
        {filtered.length} exploitant{filtered.length > 1 ? "s" : ""} sur {operators.length}
      </p>

      {filtered.length === 0 ? (
        <p className="border-t border-white/10 py-8 text-sm text-white/50">
          Aucun exploitant ne correspond à cette recherche.
        </p>
      ) : (
        <ul>
          {filtered.map((operator) => (
            <li
              key={operator.id}
              className="grid grid-cols-2 items-center gap-4 border-t border-white/10 py-4 transition-colors last:border-b hover:bg-white/[0.03] sm:grid-cols-5"
            >
              <div className="col-span-2">
                <p className="font-medium text-white">{operator.name}</p>
                <p className="text-sm text-white/40">{operator.email}</p>
              </div>
              <p className="hidden text-sm text-white/60 sm:block">
                {operator.zoneCount} zone{operator.zoneCount > 1 ? "s" : ""}
              </p>
              <p className="hidden text-sm text-white/60 sm:block">
                {operator.subscriptionPlan ?? "—"}
              </p>
              <div className="flex items-center gap-2 justify-self-end sm:justify-self-start">
                {operator.subscriptionStatus !== null && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_CLASSES[operator.subscriptionStatus] ?? "bg-white/30"}`}
                    aria-hidden="true"
                  />
                )}
                <span className="text-sm text-white/70">
                  {operator.subscriptionStatus !== null
                    ? formatSubscriptionStatusLabel(operator.subscriptionStatus)
                    : "—"}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
