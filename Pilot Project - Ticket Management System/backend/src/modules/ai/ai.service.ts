import { Type } from "@google/genai";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { Priority, Sentiment } from "../../generated/prisma/client.js";
import { enqueueTicketTriage } from "../../queues/ticket.queue.js";
import { AppError } from "../../utils/AppError.js";
import { GEMINI_MODEL, geminiClient } from "./gemini.client.js";

const triageOutputSchema = z.object({
  sentiment: z.enum(Sentiment),
  priority: z.enum(Priority),
  departmentName: z.string().nullable(),
  reasoning: z.string().min(1),
});

export type TriageResult = z.infer<typeof triageOutputSchema>;

// 1. Background Job ke liye: Structured JSON Output (Sentiment + Priority + Department)
export async function triageTicketWithAI(
  title: string,
  description: string,
  departmentNames: string[]
): Promise<TriageResult> {
  if (!geminiClient) {
    throw new AppError(503, "GEMINI_API_KEY is not configured.");
  }

  const prompt = `You are an enterprise support triage assistant.
Analyze the following support ticket and classify:
1. sentiment: POSITIVE, NEUTRAL, NEGATIVE, or ANGRY
2. priority: LOW, MEDIUM, HIGH, or URGENT
3. departmentName: pick the single best match from [${departmentNames.join(", ")}] or null if unclear
4. reasoning: 1 concise sentence explaining why.

Ticket Title: ${title}
Ticket Description: ${description}`;

  const response = await geminiClient.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: Type.OBJECT,
        properties: {
          sentiment: { type: Type.STRING, enum: ["POSITIVE", "NEUTRAL", "NEGATIVE", "ANGRY"] },
          priority: { type: Type.STRING, enum: ["LOW", "MEDIUM", "HIGH", "URGENT"] },
          departmentName: { type: Type.STRING, nullable: true },
          reasoning: { type: Type.STRING },
        },
        required: ["sentiment", "priority", "departmentName", "reasoning"],
      },
    },
  });

  if (!response.text) {
    throw new Error("Empty response from Gemini API");
  }

  return triageOutputSchema.parse(JSON.parse(response.text));
}

// 2. On-Demand Thread Summarization (Staff only)
export async function summarizeTicket(ticketId: string) {
  if (!geminiClient) {
    throw new AppError(503, "GEMINI_API_KEY is not configured.");
  }

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: {
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true, role: true } } },
      },
    },
  });
  if (!ticket || ticket.deletedAt) throw new AppError(404, "Ticket not found.");

  const threadText = ticket.comments
    .map((c) => `[${c.author.role} - ${c.author.name}${c.isInternal ? " (Internal)" : ""}]: ${c.body}`)
    .join("\n");

  const response = await geminiClient.models.generateContent({
    model: GEMINI_MODEL,
    contents: `Summarize this support ticket and its conversation in 3 concise plain-text bullet points (max 80 words total). Do not use markdown bold (**) or headers:\n\nTitle: ${ticket.title}\nDescription: ${ticket.description}\n\nComments:\n${threadText || "No comments yet."}`,
  });

  const aiSummary = response.text?.trim() ?? "Unable to generate summary.";

  await prisma.ticket.update({
    where: { id: ticketId },
    data: { aiSummary },
  });

  return { aiSummary };
}

// 3. On-Demand Draft Reply for Agent (Staff only)
export async function draftAgentReply(ticketId: string) {
  if (!geminiClient) {
    throw new AppError(503, "GEMINI_API_KEY is not configured.");
  }

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: {
      creator: { select: { name: true } },
      comments: {
        where: { isInternal: false },
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true, role: true } } },
      },
    },
  });
  if (!ticket || ticket.deletedAt) throw new AppError(404, "Ticket not found.");
  if (ticket.status === "CLOSED") {
    throw new AppError(400, "Cannot draft a reply for a closed ticket.");
  }

  const publicThread = ticket.comments
    .map((c) => `[${c.author.name}]: ${c.body}`)
    .join("\n");

  const response = await geminiClient.models.generateContent({
    model: GEMINI_MODEL,
    contents: `Write a polite, empathetic, and concise support reply addressed to ${ticket.creator.name}. Do not invent fake ETAs.\n\nTicket: ${ticket.title}\nIssue: ${ticket.description}\n\nPublic Replies:\n${publicThread || "None yet."}`,
  });

  const aiSuggestedReply = response.text?.trim() ?? "";

  await prisma.ticket.update({
    where: { id: ticketId },
    data: { aiSuggestedReply },
  });

  return { aiSuggestedReply };
}

// 4. Manual Retry for AI Triage (Staff only)
export async function retryTicketTriage(ticketId: string) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: { id: true, deletedAt: true },
  });
  if (!ticket || ticket.deletedAt) {
    throw new AppError(404, "Ticket not found.");
  }

  await prisma.ticket.update({
    where: { id: ticketId },
    data: { aiStatus: "PENDING" },
  });

  await enqueueTicketTriage(ticketId, { forceRetry: true });
  return { aiStatus: "PENDING" as const };
}