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

export const createRouterSchema = z.object({
  zoneId: z.string().cuid(),
  host: z.string().min(3),
  apiPort: z.number().int().positive().default(8728),
  username: z.string().min(1),
  password: z.string().min(1),
  connectionMode: z.enum(["direct", "agent"]).default("direct"),
});
export type CreateRouterInput = z.infer<typeof createRouterSchema>;

export const createForfaitSchema = z.object({
  zoneId: z.string().cuid(),
  name: z.string().min(2),
  durationMinutes: z.number().int().positive(),
  dataCapMb: z.number().int().positive().optional(),
  priceGnf: z.number().int().positive(),
});
export type CreateForfaitInput = z.infer<typeof createForfaitSchema>;

export const purchaseTicketSchema = z.object({
  zoneId: z.string().cuid(),
  forfaitId: z.string().cuid(),
  buyerPhone: z
    .string()
    .regex(/^\+?[0-9]{8,15}$/, "Numéro de téléphone invalide"),
  paymentProvider: z.enum(["orange_money", "mtn_momo"]),
});
export type PurchaseTicketInput = z.infer<typeof purchaseTicketSchema>;

// NOTE: schéma du webhook de l'agrégateur de paiement — à ajuster une fois
// le fournisseur réel choisi (CinetPay/PawaPay/Kkiapay) car chacun a un
// format de payload différent. Ce schéma représente le contrat interne
// normalisé que nos adaptateurs services/payment doivent produire.
export const paymentWebhookSchema = z.object({
  reference: z.string(),
  status: z.enum(["success", "failed"]),
  amountGnf: z.number().int().positive(),
  signature: z.string(),
});
export type PaymentWebhookPayload = z.infer<typeof paymentWebhookSchema>;
