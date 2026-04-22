import { fetchCard, isValidCardId } from "../lib/jira.ts";

export async function handleJira(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const cardId = url.pathname.split("/").pop() ?? "";

  if (!isValidCardId(cardId)) {
    return Response.json({ error: "invalid card id" }, { status: 400 });
  }

  try {
    const card = await fetchCard(cardId);
    return Response.json(card);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 502 });
  }
}
