import { db } from "@/lib/db";
import { generateVoucherCode } from "@/lib/pricing";
import { getMikrotikClient } from "@/services/mikrotik/client";

const MAX_MIKROTIK_RETRIES = 3;

export type ActivateTicketResult =
  | { readonly ok: true; readonly voucherCode: string }
  | { readonly ok: false; readonly reason: string };

/**
 * Active un ticket déjà payé : génère un voucher et le pousse sur le
 * MikroTik de la zone concernée.
 *
 * NOTE: on retente jusqu'à 3 fois la création du voucher côté MikroTik
 * avant d'abandonner, car le routeur peut être temporairement injoignable
 * (coupure réseau côté exploitant) sans que cela signifie un échec
 * définitif — voir rules.md #7 pour la convention de commentaire NOTE.
 */
export async function activatePaidTicket(ticketId: string): Promise<ActivateTicketResult> {
  const ticket = await db.ticket.findUnique({
    where: { id: ticketId },
    include: { zone: { include: { router: true } }, forfait: true },
  });

  if (!ticket) {
    return { ok: false, reason: "Ticket introuvable" };
  }
  if (ticket.status !== "PAID") {
    return { ok: false, reason: `Statut inattendu: ${ticket.status}` };
  }
  if (!ticket.zone.router) {
    return { ok: false, reason: "Aucun routeur associé à cette zone" };
  }

  const voucherCode = generateVoucherCode();
  const mikrotik = getMikrotikClient();

  for (let attempt = 1; attempt <= MAX_MIKROTIK_RETRIES; attempt += 1) {
    const result = await mikrotik.createHotspotUser({
      routerId: ticket.zone.router.id,
      username: voucherCode,
      password: voucherCode,
      durationMinutes: ticket.forfait.durationMinutes,
      dataCapMb: ticket.forfait.dataCapMb ?? undefined,
    });

    if (result.ok) {
      await db.ticket.update({
        where: { id: ticket.id },
        data: { status: "ACTIVATED", voucherCode, activatedAt: new Date() },
      });
      return { ok: true, voucherCode };
    }

    if (attempt === MAX_MIKROTIK_RETRIES) {
      // NOTE: on garde le ticket en statut PAID (pas FAILED) après épuisement
      // des tentatives : l'argent a été prélevé, il ne faut pas le perdre de
      // vue. Un job de reprise ou une alerte support doit intervenir manuellement.
      return { ok: false, reason: result.reason };
    }
  }

  return { ok: false, reason: "Échec inattendu de l'activation" };
}
