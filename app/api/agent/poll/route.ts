import { NextResponse } from "next/server";
import { authenticateAgent } from "@/features/mikrotik/authenticateAgent";
import { claimAgentCommands, markAgentSeen } from "@/features/mikrotik/agentQueue";
import { AGENT_POLL_INTERVAL_MS } from "@/lib/agent-protocol";
import { agentPollRequestSchema, type AgentPollResponse } from "@/types/agent-protocol";

// NOTE: appelé en boucle par l'agent local (toutes les AGENT_POLL_INTERVAL_MS).
// Chaque appel sert à la fois de signal de vie (statut "en ligne" du routeur)
// et de récupération des commandes en attente. POST plutôt que GET car
// l'appel modifie l'état (commandes réservées, lastSeenAt).
export async function POST(request: Request): Promise<NextResponse> {
  const agent = await authenticateAgent(request);
  if (!agent) {
    return NextResponse.json({ error: "Agent non authentifié" }, { status: 401 });
  }

  const parsed = agentPollRequestSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const now = new Date();
  await markAgentSeen(agent.routerId, now);
  const commands = parsed.data.dryRun ? [] : await claimAgentCommands(agent.routerId, now);

  const body: AgentPollResponse = { commands, pollIntervalMs: AGENT_POLL_INTERVAL_MS };
  return NextResponse.json(body);
}
