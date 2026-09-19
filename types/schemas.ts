import { z } from "zod";

// NOTE: toute donnée externe (formulaire, webhook, réponse API tierce) doit
// être validée via ces schémas avant d'entrer dans la logique métier —
// rules.md #1 (pas de "any", typage fort bout en bout).

export const registerOperatorSchema = z.object({
  name: z.string().min(2, "Nom trop court"),
  email: z.string().email(),
  password: z.string().min(8, "8 caractères minimum"),
});
export type RegisterOperatorInput = z.infer<typeof registerOperatorSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const createZoneSchema = z.object({
  name: z.string().min(2),
  address: z.string().optional(),
});
export type CreateZoneInput = z.infer<typeof createZoneSchema>;

// NOTE: en mode "agent", host/username/password ne sont pas nécessaires
// côté plateforme — c'est l'agent local qui connaît les identifiants
// RouterOS de son propre LAN (voir prisma/schema.prisma). Le refine ci-
// dessous n'exige ces champs qu'en mode "direct".
export const createRouterSchema = z
  .object({
    zoneId: z.string().cuid(),
    host: z.string().min(3).optional(),
    apiPort: z.number().int().positive().default(8728),
    username: z.string().min(1).optional(),
    password: z.string().min(1).optional(),
    connectionMode: z.enum(["direct", "agent"]).default("direct"),
  })
  .refine(
    (data) => data.connectionMode !== "direct" || (data.host && data.username && data.password),
    { message: "IP, nom d'utilisateur et mot de passe requis en mode IP publique directe" },
  );
export type CreateRouterInput = z.infer<typeof createRouterSchema>;

export const createForfaitSchema = z.object({
  zoneId: z.string().cuid(),
  name: z.string().min(2),
  durationMinutes: z.number().int().positive(),
  dataCapMb: z.number().int().positive().optional(),
  priceGnf: z.number().int().positive(),
});
export type CreateForfaitInput = z.infer<typeof createForfaitSchema>;

export const updateForfaitSchema = z.object({ isActive: z.boolean() });
export type UpdateForfaitInput = z.infer<typeof updateForfaitSchema>;

export const purchaseTicketSchema = z.object({
  zoneId: z.string().cuid(),
  forfaitId: z.string().cuid(),
  buyerPhone: z
    .string()
    .regex(/^\+?[0-9]{8,15}$/, "Numéro de téléphone invalide"),
  paymentProvider: z.enum(["orange_money", "mtn_momo"]),
});
export type PurchaseTicketInput = z.infer<typeof purchaseTicketSchema>;

// NOTE: pas de schéma zod pour le webhook de paiement — CinetPay poste en
// application/x-www-form-urlencoded avec des champs propres à leur API
// (cpm_trans_id, etc.), parsés directement dans CinetpayAggregator.confirmPayment.
// Le contrat normalisé côté application est ConfirmPaymentResult
// (voir services/payment/aggregator.ts), pas un schéma d'entrée brut.
