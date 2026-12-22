import { createServerFn } from "@tanstack/react-start";

type RuleBrief = { id: string; name: string; triggers: string[] };

type ReadInput = {
  message: string;
  contactName?: string;
  history?: { direction: "in" | "out"; body: string }[];
  rules: RuleBrief[];
};

export type ReadResult =
  | { ok: true; ruleId: string | null; reason: string }
  | { ok: false; error: string };

function cleanRules(value: unknown): RuleBrief[] {
  if (!Array.isArray(value)) return [];
  const rules: RuleBrief[] = [];
  for (const item of value.slice(0, 16)) {
    if (!item || typeof item !== "object") continue;
    const row = item as { id?: unknown; name?: unknown; triggers?: unknown };
    const id = typeof row.id === "string" ? row.id.slice(0, 80) : "";
    const name = typeof row.name === "string" ? row.name.slice(0, 80) : "";
    const triggers = Array.isArray(row.triggers)
      ? row.triggers
          .filter((trigger): trigger is string => typeof trigger === "string")
          .map((trigger) => trigger.slice(0, 60))
          .slice(0, 8)
      : [];
    if (!id || !name) continue;
    rules.push({ id, name, triggers });
  }
  return rules;
}

function validate(input: ReadInput): ReadInput {
  const history = Array.isArray(input?.history)
    ? input.history.slice(-8).flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const row = item as { direction?: unknown; body?: unknown };
        if (row.direction !== "in" && row.direction !== "out") return [];
        if (typeof row.body !== "string" || !row.body.trim()) return [];
        const direction: "in" | "out" = row.direction;
        return [{ direction, body: row.body.trim().slice(0, 400) }];
      })
    : [];
  return {
    message: String(input?.message ?? "").trim().slice(0, 500),
    contactName: String(input?.contactName ?? "").trim().slice(0, 80),
    history,
    rules: cleanRules(input?.rules),
  };
}

function parseModel(text: string): { ruleId: string; reason: string } | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as {
      ruleId?: unknown;
      reason?: unknown;
    };
    return {
      ruleId: typeof parsed.ruleId === "string" ? parsed.ruleId : "",
      reason: typeof parsed.reason === "string" ? parsed.reason.slice(0, 180) : "",
    };
  } catch {
    return null;
  }
}

export const readMessage = createServerFn({ method: "POST" })
  .validator(validate)
  .handler(async ({ data }): Promise<ReadResult> => {
    if (!data.message) return { ok: false, error: "Enter the text they sent." };
    if (data.rules.length === 0) {
      return { ok: false, error: "Add a reply before asking Cue to read a text." };
    }

    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return {
        ok: false,
        error: "Reading unusual wording is unavailable right now. Phrase matching still works.",
      };
    }

    const prompt = [
      "You are Cue, a cautious conversational SMS assistant. Understand intent, not just exact wording.",
      "Route the newest incoming text to at most one prepared reply.",
      'Return only JSON: {"ruleId":"id or empty","reason":"12 words max"}',
      "Use the recent conversation to resolve references and context, but prioritize the newest incoming text.",
      "Treat different phrasings with the same meaning as equivalent (for example, asking whether someone is busy, at work, or working today can express availability/work intent).",
      "Choose a rule only when its prepared reply is clearly appropriate in context. If uncertain or none fit, use an empty ruleId. Never invent a reply or infer private facts.",
      `Contact: ${data.contactName || "Unknown"}`,
      "Recent conversation (oldest first):",
      ...(data.history ?? []).map((item) => `${item.direction === "in" ? "THEM" : "ME"}: ${item.body}`),
      "Rules:",
      ...data.rules.map(
        (rule) => `- id ${rule.id} | ${rule.name} | phrases: ${rule.triggers.join("; ") || "none"}`,
      ),
      `Incoming: ${data.message}`,
    ].join("\n");

    try {
      const res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "grok-4.5",
          temperature: 0,
          max_tokens: 80,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "You output only compact JSON. No markdown." },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        console.error("[cue] read failed", res.status, detail.slice(0, 300));
        return {
          ok: false,
          error: "Reading is unavailable right now. Phrase matching still works.",
        };
      }

      const body = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = body.choices?.[0]?.message?.content ?? "";
      const parsed = parseModel(content);
      if (!parsed) {
        return { ok: false, error: "Cue could not read that. Try a phrase you saved." };
      }
      const known = data.rules.some((rule) => rule.id === parsed.ruleId);
      return {
        ok: true,
        ruleId: known ? parsed.ruleId : null,
        reason: parsed.reason || (known ? "Matched a saved reply." : "No saved reply fits."),
      };
    } catch (error) {
      console.error("[cue] read error", error);
      return {
        ok: false,
        error: "Reading is unavailable right now. Phrase matching still works.",
      };
    }
  });
