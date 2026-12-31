import type { Message, ProviderId } from "../shared/types";

/** Imported sessions from these providers can be forked into a new native CLI session using transcript context. */
export const FORKABLE_IMPORTED_PROVIDERS: ProviderId[] = ["antigravity"];

export function shouldForkImported(providerId: ProviderId, resumable: boolean): boolean {
  return !resumable && FORKABLE_IMPORTED_PROVIDERS.includes(providerId);
}

function isUsableMessage(message: Message): boolean {
  const text = message.content?.trim();
  if (!text) return false;
  if (message.role === "system") return true;
  if (message.role === "assistant" && /^(⚠|Error:|\[process exited)/i.test(text)) return false;
  return message.role === "user" || message.role === "assistant";
}

/**
 * Builds a prompt that carries prior conversation context into a brand-new CLI session.
 * Keeps the most recent messages that fit within maxChars so huge histories still work.
 */
export function buildContinuationPrompt(
  prior: Message[],
  latest: string,
  maxChars = 160_000,
  sourceName = "Google Antigravity",
): string | null {
  const usable = prior.filter(isUsableMessage);
  const lines = usable.map((m) => `${m.role === "user" ? "User" : m.role === "system" ? "Trailmeet workspace note" : "Assistant"}: ${m.content.trim()}`);
  if (!lines.length) return null;

  const selected: string[] = [];
  let used = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    const cost = line.length + 2;
    if (used + cost > maxChars) {
      if (!selected.length) {
        const room = Math.max(1000, maxChars - 80);
        selected.unshift(`…${line.slice(-room)}`);
      }
      break;
    }
    selected.unshift(line);
    used += cost;
  }
  const omitted = selected.length < lines.length;
  const transcript = `${omitted ? "[Earlier conversation was trimmed for length.]\n\n" : ""}${selected.join("\n\n")}`;

  return [
    `You are continuing a previous conversation with ${sourceName}.`,
    "Use the earlier conversation below as context and continue naturally from the user's latest message.",
    "Do not repeat or summarize the transcript unless the user asks.",
    "",
    "<previous_conversation>",
    transcript,
    "</previous_conversation>",
    "",
    "User's latest message:",
    latest,
  ].join("\n");
}
