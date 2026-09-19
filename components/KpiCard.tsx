import type { ReactElement } from "react";

type KpiCardProps = {
  readonly label: string;
  readonly value: string;
};

export function KpiCard({ label, value }: KpiCardProps): ReactElement {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </article>
  );
}
