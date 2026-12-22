import type { MatchMode, Rule } from "@/lib/echo/types";

export type MatchHit = {
  name: string;
  reply: string;
  ruleId: string | null;
  kind: "rule" | "fallback";
};

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeReg(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function triggerMatches(message: string, trigger: string): boolean {
  const text = normalizeText(message);
  const phrase = normalizeText(trigger);
  if (!text || !phrase) return false;
  if (phrase.includes(" ")) return text.includes(phrase);
  return new RegExp(`(?:^|\\s)${escapeReg(phrase)}(?:$|\\s)`, "u").test(text);
}

function applies(rule: Rule, contactId: string) {
  return rule.contactIds.length === 0 || rule.contactIds.includes(contactId);
}

function scoreRule(message: string, rule: Rule): number {
  const triggers = rule.triggers.map((trigger) => trigger.trim()).filter(Boolean);
  if (triggers.length === 0) return 0;

  if (rule.mode === "exact") {
    const text = normalizeText(message);
    const hit = triggers.find((trigger) => normalizeText(trigger) === text);
    return hit ? 1000 + normalizeText(hit).length : 0;
  }

  const hits = triggers.filter((trigger) => triggerMatches(message, trigger));
  if (rule.mode === "all") {
    if (hits.length !== triggers.length) return 0;
    return hits.reduce((sum, trigger) => sum + normalizeText(trigger).length, 0);
  }
  if (hits.length === 0) return 0;
  return Math.max(...hits.map((trigger) => normalizeText(trigger).length));
}

export function matchMessage(
  message: string,
  contactId: string,
  rules: Rule[],
  fallback: { on: boolean; reply: string },
): MatchHit | null {
  const ranked = rules
    .filter((rule) => rule.enabled && rule.reply.trim() && applies(rule, contactId))
    .map((rule) => ({ rule, score: scoreRule(message, rule) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => a.rule.priority - b.rule.priority || b.score - a.score);

  const winner = ranked[0];
  if (winner) {
    return {
      name: winner.rule.name,
      reply: winner.rule.reply,
      ruleId: winner.rule.id,
      kind: "rule",
    };
  }

  if (fallback.on && fallback.reply.trim()) {
    return {
      name: "Backup",
      reply: fallback.reply,
      ruleId: null,
      kind: "fallback",
    };
  }

  return null;
}

export const MODE_LABEL: Record<MatchMode, string> = {
  any: "Any phrase",
  all: "All phrases",
  exact: "Exact text",
};
