import { buildSnapshot } from "../snapshot.ts";

export function handleSnapshot(): Response {
  return Response.json(buildSnapshot());
}
