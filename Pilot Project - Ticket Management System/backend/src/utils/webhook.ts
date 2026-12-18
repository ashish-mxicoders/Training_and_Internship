import { logger } from "../config/logger.js";

export type WebhookEvent =
  | "ticket.created"
  | "ticket.resolved"
  | "ticket.closed"
  | "ticket.escalated"
  | "ticket.auto_closed";

export async function emitWebhookEvent(
  event: WebhookEvent,
  payload: Record<string, unknown>
) {
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) return;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event,
        timestamp: new Date().toISOString(),
        data: payload,
      }),
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) {
      logger.warn({ event, status: res.status }, "n8n webhook returned non-2xx");
    }
  } catch (err) {
    logger.warn({ event, err }, "Failed to emit n8n webhook (non-blocking)");
  }
}