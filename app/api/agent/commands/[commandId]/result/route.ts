import { NextResponse } from "next/server";
import { authenticateAgent } from "@/features/mikrotik/authenticateAgent";
import { markAgentSeen, recordAgentCommandResult } from "@/features/mikrotik/agentQueue";
import { agentCommandResultSchema } from "@/types/agent-protocol";

type RouteParams = { readonly params: { readonly commandId: string } };

// NOTE: l'agent poste ici le résultat d'une commande qu'il a exécutée sur le
// routeur. La commande doit appartenir au routeur de l'agent authentifié —
// sinon 404, sans révéler si elle existe pour un autre routeur (rules.md #9).
export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const agent = await authenticateAgent(request);
  if (!agent) {
    return NextResponse.json({ error: "Agent non authentifié" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = agentCommandResultSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const now = new Date();
  await markAgentSeen(agent.routerId, now);
  const outcome = await recordAgentCommandResult(agent.routerId, params.commandId, parsed.data, now);

  if (outcome === "not_found") {
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });
  }
  // NOTE: un résultat déjà enregistré (commande annulée pour délai dépassé,
  // ou résultat renvoyé deux fois après une coupure réseau) n'est pas une
  // erreur pour l'agent : il ne doit pas réessayer indéfiniment.
  return NextResponse.json({ ok: true, outcome });
}
