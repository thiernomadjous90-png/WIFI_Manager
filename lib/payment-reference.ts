// NOTE: le webhook de paiement (une seule URL de notification chez
// l'agrégateur) doit distinguer si une référence de transaction correspond
// à un ticket client (vente WiFi) ou à une facture d'abonnement (exploitant
// → plateforme). On le fait via un préfixe simple plutôt que deux notify_url
// différentes, pour garder un seul point d'entrée webhook à sécuriser.
const TICKET_PREFIX = "TCK-";
const SUBSCRIPTION_PREFIX = "SUB-";

export function makeTicketReference(id: string): string {
  return `${TICKET_PREFIX}${id}`;
}

export function makeSubscriptionReference(id: string): string {
  return `${SUBSCRIPTION_PREFIX}${id}`;
}

export function isTicketReference(reference: string): boolean {
  return reference.startsWith(TICKET_PREFIX);
}

export function isSubscriptionReference(reference: string): boolean {
  return reference.startsWith(SUBSCRIPTION_PREFIX);
}
