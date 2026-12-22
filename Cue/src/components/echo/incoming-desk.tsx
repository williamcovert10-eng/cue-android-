import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { matchMessage, type MatchHit } from "@/lib/echo/match";
import { copyText, openInMessages } from "@/lib/echo/phone";
import { readMessage } from "@/lib/echo/read-message";
import { useEcho } from "@/lib/echo/store";
import { isNativeSmsApp, sendNativeSms } from "@/lib/native-sms";

type DeskStatus =
  | { kind: "idle" }
  | { kind: "miss"; body: string }
  | { kind: "hold"; hit: MatchHit }
  | { kind: "sent"; hit: MatchHit }
  | { kind: "error"; text: string };

function delay(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function IncomingDesk({
  contactId,
  layout = "thread",
  onEditReplies,
  onRecognizeContact,
}: {
  contactId: string;
  layout?: "thread" | "desk";
  onEditReplies?: () => void;
  onRecognizeContact?: (contactId: string) => void;
}) {
  const contact = useEcho((state) => state.contacts.find((item) => item.id === contactId));
  const contacts = useEcho((state) => state.contacts);
  const rules = useEcho((state) => state.rules);
  const autoOn = useEcho((state) => state.autoOn);
  const fallbackOn = useEcho((state) => state.fallbackOn);
  const fallbackReply = useEcho((state) => state.fallbackReply);
  const addMessage = useEcho((state) => state.addMessage);
  const messages = useEcho((state) => state.messages);

  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"match" | "read" | null>(null);
  const [status, setStatus] = useState<DeskStatus>({ kind: "idle" });
  const [copied, setCopied] = useState(false);
  const [sentWithCue, setSentWithCue] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const suggestions = rules
    .filter(
      (rule) =>
        rule.enabled && (rule.contactIds.length === 0 || rule.contactIds.includes(contactId)),
    )
    .sort((a, b) => a.priority - b.priority)
    .map((rule) => rule.triggers.find((trigger) => trigger.trim()))
    .filter((trigger): trigger is string => Boolean(trigger))
    .slice(0, 4);

  async function sendHit(hit: MatchHit) {
    if (!contact) return;
    setSentWithCue(false);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (autoOn) {
      setBusy("match");
      await delay(reduced ? 0 : 640);
    }
    if (!mounted.current) return;
    if (autoOn && isNativeSmsApp()) {
      try {
        await sendNativeSms(contact.phone, hit.reply);
        setSentWithCue(true);
      } catch (error) {
        setStatus({
          kind: "error",
          text: error instanceof Error ? error.message : "Could not send the SMS.",
        });
        setBusy(null);
        return;
      }
    }
    addMessage({
      contactId,
      direction: "out",
      body: hit.reply,
      auto: true,
      ruleName: hit.name,
    });
    setStatus({ kind: "sent", hit });
    setBusy(null);
    setCopied(false);
  }

  async function runMatch(text?: string) {
    const body = (text ?? draft).trim();
    if (!body || !contact || busy) return;
    setSentWithCue(false);
    addMessage({ contactId, direction: "in", body, auto: false, ruleName: null });
    const hit = matchMessage(body, contactId, rules, { on: fallbackOn, reply: fallbackReply });
    if (!hit) {
      setStatus({ kind: "miss", body });
      return;
    }
    setDraft("");
    if (!autoOn) {
      setStatus({ kind: "hold", hit });
      return;
    }
    await sendHit(hit);
  }

  async function readIt() {
    if (!contact || status.kind !== "miss" || busy) return;
    setSentWithCue(false);
    setBusy("read");
    setStatus({ kind: "idle" });
    try {
      const applicable = rules
        .filter(
          (rule) =>
            rule.enabled && (rule.contactIds.length === 0 || rule.contactIds.includes(contactId)),
        )
        .map((rule) => ({ id: rule.id, name: rule.name, triggers: rule.triggers }));
      const result = await readMessage({
        data: {
          message: status.body,
          contactName: contact.name,
          history: messages
            .filter((item) => item.contactId === contactId)
            .slice(-8)
            .map((item) => ({ direction: item.direction, body: item.body })),
          rules: applicable,
        },
      });
      if (!mounted.current) return;
      if (!result.ok) {
        setStatus({ kind: "error", text: result.error });
        return;
      }
      const rule = rules.find((item) => item.id === result.ruleId);
      if (!rule) {
        setStatus({
          kind: "error",
          text: "No saved reply fits that text.",
        });
        return;
      }
      setDraft("");
      const hit: MatchHit = {
        name: rule.name,
        reply: rule.reply,
        ruleId: rule.id,
        kind: "rule",
      };
      if (!autoOn) {
        setStatus({ kind: "hold", hit });
        return;
      }
      await sendHit(hit);
    } catch {
      if (mounted.current) {
        setStatus({ kind: "error", text: "Could not read that message." });
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  }

  function onDraft(value: string) {
    if (onRecognizeContact && value.includes("\n")) {
      const lines = value.split(/\n/);
      const head = lines[0]?.trim() ?? "";
      const body = lines.slice(1).join("\n").trim();
      const found = contacts.find((item) => item.name.toLowerCase() === head.toLowerCase());
      if (found && body) {
        if (found.id !== contactId) onRecognizeContact(found.id);
        setDraft(body);
        return;
      }
    }
    setDraft(value);
  }

  async function copyReply(reply: string) {
    const ok = await copyText(reply);
    setCopied(ok);
  }

  async function sendReplyFromCue(reply: string) {
    if (!contact) return;
    if (!isNativeSmsApp()) {
      setStatus({
        kind: "error",
        text: "Direct sending is available in the Android app.",
      });
      return;
    }
    setBusy("match");
    try {
      await sendNativeSms(contact.phone, reply);
      setSentWithCue(true);
      addMessage({
        contactId,
        direction: "out",
        body: reply,
        auto: false,
        ruleName: ready?.name ?? null,
      });
      setStatus({ kind: "sent", hit: ready ?? { name: "Reply", reply, ruleId: null, kind: "rule" } });
    } catch (error) {
      setStatus({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not send the SMS.",
      });
    } finally {
      setBusy(null);
    }
  }

  if (!contact) return null;

  const ready = status.kind === "sent" || status.kind === "hold" ? status.hit : null;

  return (
    <div className="border-t border-border p-4">
      <label className="mb-2 block text-sm font-medium" htmlFor={`incoming-${contactId}`}>
        Text they sent
      </label>
      {draft.length === 0 && suggestions.length > 0 ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {suggestions.map((phrase) => (
            <button
              key={phrase}
              type="button"
              className="press min-h-11 rounded-full border border-border px-3 text-sm text-foreground hover:bg-muted disabled:opacity-40"
              disabled={busy !== null}
              onClick={() => void runMatch(phrase)}
            >
              {phrase}
            </button>
          ))}
        </div>
      ) : null}
      <Textarea
        id={`incoming-${contactId}`}
        value={draft}
        placeholder="Paste or type their message"
        onChange={(event) => onDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void runMatch();
          }
        }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => void runMatch()} disabled={!draft.trim() || busy !== null}>
          {busy === "match" ? "Matching…" : "Match reply"}
        </Button>
        {onEditReplies ? (
          <Button variant="secondary" onClick={onEditReplies}>
            Edit replies
          </Button>
        ) : null}
      </div>

      <div className="mt-3" aria-live="polite">
        {busy === "match" ? <p className="soft-pulse text-sm text-muted-foreground">Matching a reply…</p> : null}
        {busy === "read" ? <p className="soft-pulse text-sm text-muted-foreground">Reading the wording…</p> : null}
        {status.kind === "miss" ? (
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="text-sm font-medium">No saved phrase matches that.</p>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">
              Read it once to see if it means the same thing as a reply you already wrote.
            </p>
            <Button className="mt-3" onClick={() => void readIt()} disabled={busy === "read"}>
              {busy === "read" ? "Reading…" : "Read this message"}
            </Button>
          </div>
        ) : null}
        {status.kind === "error" ? <p className="text-sm text-destructive">{status.text}</p> : null}
        {status.kind === "hold" ? (
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="text-sm font-medium">Auto is off. This matches {status.hit.name}.</p>
            {layout === "desk" ? (
              <p className="mt-2 text-sm text-pretty text-foreground">{status.hit.reply}</p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => void sendHit(status.hit)}>Add reply</Button>
              <Button variant="ghost" onClick={() => setStatus({ kind: "idle" })}>
                Dismiss
              </Button>
            </div>
          </div>
        ) : null}
        {ready && status.kind === "sent" ? (
          <div className="rounded-lg border border-border p-3">
            <p className="text-sm font-medium">
              {ready.kind === "fallback" ? "Backup reply is ready" : `Matched ${ready.name}`}
            </p>
            {layout === "desk" ? (
              <p className="mt-2 text-sm text-pretty text-muted-foreground">{ready.reply}</p>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">It is in the thread. Send it from your phone when you are ready.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void copyReply(ready.reply)}>
                {copied ? "Copied" : "Copy reply"}
              </Button>
              {!sentWithCue ? (
                <Button variant="secondary" onClick={() => openInMessages(contact.phone, ready.reply)}>
                  Open in Messages
                </Button>
              ) : null}
              {isNativeSmsApp() ? (
                <Button
                  onClick={() => void sendReplyFromCue(ready.reply)}
                  disabled={busy !== null || sentWithCue}
                >
                  {sentWithCue ? "Sent by Cue" : "Send with Cue"}
                </Button>
              ) : null}
              {sentWithCue ? (
                <p className="w-full text-xs text-muted-foreground">
                  Android accepted the text; carrier delivery is not confirmed.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
