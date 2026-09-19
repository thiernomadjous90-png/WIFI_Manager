import type { ReactElement, ReactNode } from "react";
import { Space_Grotesk, Inter } from "next/font/google";

// NOTE: typographie volontairement distincte du reste de l'app (qui utilise
// la police système par défaut) — seule la section admin adopte cette
// identité visuelle plus affirmée, réservée à l'usage interne de
// l'opérateur de la plateforme (rules.md #4, Tailwind utility-first :
// chargement via next/font/google, application via classes arbitraires
// font-[family-name:...], pas de CSS custom).
const displayFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-admin-display",
});

const bodyFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-admin-body",
});

export default function AdminLayout({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <div
      className={`${displayFont.variable} ${bodyFont.variable} min-h-screen bg-[#0A1512] font-[family-name:var(--font-admin-body)] text-[#EDF3F0]`}
    >
      {children}
    </div>
  );
}
