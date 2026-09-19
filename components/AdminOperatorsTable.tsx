import type { ReactElement } from "react";
import { formatSubscriptionStatusLabel, getSubscriptionStatusTone } from "@/lib/admin-format";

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

type AdminOperatorsTableProps = {
  readonly operators: readonly OperatorRow[];
};

const TONE_CLASSES: Record<string, string> = {
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800",
  slate: "bg-slate-100 text-slate-600",
};

export function AdminOperatorsTable({ operators }: AdminOperatorsTableProps): ReactElement {
  if (operators.length === 0) {
    return <p className="text-sm text-slate-500">Aucun exploitant inscrit pour l&apos;instant.</p>;
  }

  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-slate-500">
          <th className="py-2">Exploitant</th>
          <th>Inscrit le</th>
          <th>Zones</th>
          <th>Palier</th>
          <th>Statut</th>
          <th>Expire le</th>
        </tr>
      </thead>
      <tbody>
        {operators.map((operator) => (
          <tr key={operator.id} className="border-b border-slate-100">
            <td className="py-2">
              <p className="font-medium">{operator.name}</p>
              <p className="text-slate-500">{operator.email}</p>
            </td>
            <td>{operator.createdAt.toLocaleDateString("fr-FR")}</td>
            <td>{operator.zoneCount}</td>
            <td>{operator.subscriptionPlan ?? "—"}</td>
            <td>
              {operator.subscriptionStatus !== null ? (
                <span
                  className={`rounded-full px-2 py-1 text-xs font-medium ${TONE_CLASSES[getSubscriptionStatusTone(operator.subscriptionStatus)]}`}
                >
                  {formatSubscriptionStatusLabel(operator.subscriptionStatus)}
                </span>
              ) : (
                "—"
              )}
            </td>
            <td>
              {operator.currentPeriodEnd !== null
                ? operator.currentPeriodEnd.toLocaleDateString("fr-FR")
                : "—"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
