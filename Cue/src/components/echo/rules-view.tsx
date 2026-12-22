import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MODE_LABEL, matchMessage } from "@/lib/echo/match";
import { useEcho } from "@/lib/echo/store";
import type { MatchMode, Rule } from "@/lib/echo/types";

const MODES: MatchMode[] = ["any", "all", "exact"];

function blankRule(): Rule {
  return {
    id: `r-${crypto.randomUUID()}`,
    name: "",
    triggers: [],
    mode: "any",
    reply: "",
    enabled: true,
    contactIds: [],
    priority: 0,
  };
}

function firstEmoji(input: string) {
  const trimmed = input.trim();
  if (!trimmed || typeof Intl.Segmenter === "undefined") {
    const char = Array.from(trimmed)[0] ?? "";
    return /\p{Extended_Pictographic}/u.test(char) ? char : null;
  }
  const grapheme = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(trimmed)][0]
    ?.segment;
  if (!grapheme || !/\p{Extended_Pictographic}/u.test(grapheme)) return null;
  return grapheme;
}

function insertAt(value: string, insert: string, start: number, end: number) {
  return {
    next: value.slice(0, start) + insert + value.slice(end),
    caret: start + insert.length,
  };
}

export function RulesView() {
  const rules = useEcho((state) => state.rules);
  const contacts = useEcho((state) => state.contacts);
  const emojis = useEcho((state) => state.emojis);
  const fallbackOn = useEcho((state) => state.fallbackOn);
  const fallbackReply = useEcho((state) => state.fallbackReply);
  const saveRule = useEcho((state) => state.saveRule);
  const removeRule = useEcho((state) => state.removeRule);
  const moveRule = useEcho((state) => state.moveRule);
  const setRuleEnabled = useEcho((state) => state.setRuleEnabled);
  const addEmoji = useEcho((state) => state.addEmoji);
  const removeEmoji = useEcho((state) => state.removeEmoji);
  const setFallbackOn = useEcho((state) => state.setFallbackOn);
  const setFallbackReply = useEcho((state) => state.setFallbackReply);

  const ordered = [...rules].sort((a, b) => a.priority - b.priority);
  const [draft, setDraft] = useState<Rule | null>(null);
  const [scopeAll, setScopeAll] = useState(true);
  const [phrase, setPhrase] = useState("");
  const [error, setError] = useState("");
  const [sample, setSample] = useState("");
  const [emojiDraft, setEmojiDraft] = useState("");
  const [emojiNote, setEmojiNote] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);

  function openNew() {
    setDraft(blankRule());
    setScopeAll(true);
    setPhrase("");
    setError("");
    setSample("");
  }

  function addPhrase() {
    if (!draft) return;
    const next = phrase.trim();
    if (!next) return;
    if (draft.triggers.some((trigger) => trigger.toLowerCase() === next.toLowerCase())) {
      setPhrase("");
      return;
    }
    setDraft({ ...draft, triggers: [...draft.triggers, next.slice(0, 80)] });
    setPhrase("");
  }

  function save() {
    if (!draft) return;
    if (!draft.name.trim()) {
      setError("Name this reply.");
      return;
    }
    if (draft.triggers.length === 0) {
      setError("Add at least one phrase to listen for.");
      return;
    }
    if (!draft.reply.trim()) {
      setError("Write the text Cue should send.");
      return;
    }
    if (!scopeAll && draft.contactIds.length === 0) {
      setError("Choose at least one person, or leave it on everyone.");
      return;
    }
    saveRule({
      ...draft,
      name: draft.name.trim(),
      reply: draft.reply.trim(),
      contactIds: scopeAll ? [] : draft.contactIds,
    });
    setDraft(null);
  }

  function putEmoji(symbol: string) {
    if (!draft) return;
    const node = replyRef.current;
    const start = node?.selectionStart ?? draft.reply.length;
    const end = node?.selectionEnd ?? draft.reply.length;
    const result = insertAt(draft.reply, symbol, start, end);
    setDraft({ ...draft, reply: result.next });
    requestAnimationFrame(() => {
      node?.focus();
      node?.setSelectionRange(result.caret, result.caret);
    });
  }

  function addSymbol() {
    const symbol = firstEmoji(emojiDraft);
    if (!symbol) {
      setEmojiNote("Paste one emoji.");
      return;
    }
    addEmoji(symbol);
    setEmojiDraft("");
    setEmojiNote("");
  }

  const sampleHit =
    draft && sample.trim()
      ? matchMessage(
          sample,
          scopeAll ? "anyone" : (draft.contactIds[0] ?? "none"),
          [
            {
              ...draft,
              enabled: true,
              reply: draft.reply.trim() || "Ready",
              contactIds: scopeAll ? [] : draft.contactIds,
            },
          ],
          { on: false, reply: "" },
        )
      : null;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl leading-tight">Replies</h2>
            <p className="mt-1 max-w-lg text-sm text-pretty text-muted-foreground">
              Write a few texts you would send. Cue listens for the phrases and uses the reply that fits.
            </p>
          </div>
          <Button onClick={openNew}>New reply</Button>
        </div>

        <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="text-base font-medium">Emoji in your texts</h3>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            These drop into a reply while you edit it. Tap one here to remove it.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {emojis.map((symbol) => (
              <button
                key={symbol}
                type="button"
                className="press grid size-11 place-items-center rounded-md border border-border text-base hover:bg-muted"
                aria-label={`Remove ${symbol}`}
                onClick={() => removeEmoji(symbol)}
              >
                {symbol}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Input
              value={emojiDraft}
              onChange={(event) => setEmojiDraft(event.target.value)}
              placeholder="Add an emoji"
              aria-label="Add an emoji"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addSymbol();
                }
              }}
            />
            <Button variant="secondary" onClick={addSymbol}>
              Add
            </Button>
          </div>
          {emojiNote ? <p className="mt-2 text-sm text-destructive">{emojiNote}</p> : null}
        </section>

        <div className="flex flex-col gap-3">
          {ordered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No replies yet. Add the first one.</p>
          ) : (
            ordered.map((rule, index) => {
              const who =
                rule.contactIds.length === 0
                  ? "Everyone"
                  : contacts
                      .filter((contact) => rule.contactIds.includes(contact.id))
                      .map((contact) => contact.name)
                      .join(", ") || "No one selected";
              return (
                <article key={rule.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-medium">{rule.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {MODE_LABEL[rule.mode]} · {who}
                      </p>
                    </div>
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={(enabled) => setRuleEnabled(rule.id, enabled)}
                      label={`${rule.name} enabled`}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {rule.triggers.map((trigger) => (
                      <span
                        key={trigger}
                        className="rounded-full border border-border px-3 py-1 text-sm text-foreground"
                      >
                        {trigger}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 line-clamp-3 text-sm text-pretty text-muted-foreground">{rule.reply}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setDraft(rule);
                        setScopeAll(rule.contactIds.length === 0);
                        setError("");
                        setPhrase("");
                        setSample("");
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={index === 0}
                      onClick={() => moveRule(rule.id, -1)}
                    >
                      Move up
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={index === ordered.length - 1}
                      onClick={() => moveRule(rule.id, 1)}
                    >
                      Move down
                    </Button>
                    {pendingDelete === rule.id ? (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => removeRule(rule.id)}>
                          Confirm delete
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setPendingDelete(null)}>
                          Keep
                        </Button>
                      </>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => setPendingDelete(rule.id)}>
                        Delete
                      </Button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        <section className="rounded-xl border border-border p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-medium">If nothing matches</h3>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">
                Leave this off to stay quiet. Turn it on to send one backup line.
              </p>
            </div>
            <Switch checked={fallbackOn} onCheckedChange={setFallbackOn} label="Backup reply" />
          </div>
          <Textarea
            className="mt-3"
            value={fallbackReply}
            aria-label="Backup reply"
            onChange={(event) => setFallbackReply(event.target.value)}
          />
        </section>
      </div>

      <Modal
        open={draft !== null}
        onOpenChange={(open) => {
          if (!open) setDraft(null);
        }}
        title={draft && ordered.some((rule) => rule.id === draft.id) ? "Edit reply" : "New reply"}
        description="Phrases are matched as whole words, so a short one will not fire inside a longer word."
      >
        {draft ? (
          <div className="flex flex-col gap-4">
            <div>
              <Label htmlFor="rule-name">Name</Label>
              <Input
                id="rule-name"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                placeholder="Running late"
              />
            </div>
            <div>
              <Label htmlFor="rule-phrase">Phrases to recognize</Label>
              <div className="flex gap-2">
                <Input
                  id="rule-phrase"
                  value={phrase}
                  onChange={(event) => setPhrase(event.target.value)}
                  placeholder="running late"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addPhrase();
                    }
                  }}
                />
                <Button variant="secondary" onClick={addPhrase}>
                  Add
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {draft.triggers.map((trigger) => (
                  <button
                    key={trigger}
                    type="button"
                    className="press min-h-11 rounded-full border border-border px-3 text-sm"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        triggers: draft.triggers.filter((item) => item !== trigger),
                      })
                    }
                  >
                    {trigger} · remove
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Match</Label>
              <div role="radiogroup" aria-label="How phrases match" className="grid grid-cols-3 gap-2">
                {MODES.map((mode) => {
                  const selected = draft.mode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`press min-h-11 rounded-md border px-2 py-2 text-sm leading-tight ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:bg-muted"}`}
                      onClick={() => setDraft({ ...draft, mode })}
                    >
                      {MODE_LABEL[mode]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <Label htmlFor="rule-reply">Reply to send</Label>
              <Textarea
                id="rule-reply"
                ref={replyRef}
                value={draft.reply}
                onChange={(event) => setDraft({ ...draft, reply: event.target.value })}
                placeholder="No rush. Text me when you are close."
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {emojis.map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    className="press grid size-11 place-items-center rounded-md border border-border text-base hover:bg-muted"
                    aria-label={`Insert ${symbol}`}
                    onClick={() => putEmoji(symbol)}
                  >
                    {symbol}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Who this is for</p>
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  Everyone
                  <Switch
                    checked={scopeAll}
                    label="Use this reply for everyone"
                    onCheckedChange={setScopeAll}
                  />
                </span>
              </div>
              {scopeAll ? (
                <p className="text-sm text-muted-foreground">Any linked person can receive this reply.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-md border border-border">
                  {contacts.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground">Add people first to limit a reply.</p>
                  ) : (
                    contacts.map((contact) => (
                      <label
                        key={contact.id}
                        className="flex min-h-11 items-center gap-3 border-b border-border px-3 last:border-b-0"
                      >
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={draft.contactIds.includes(contact.id)}
                          onChange={(event) => {
                            const next = event.target.checked
                              ? [...draft.contactIds, contact.id]
                              : draft.contactIds.filter((id) => id !== contact.id);
                            setDraft({ ...draft, contactIds: next });
                          }}
                        />
                        <span className="text-sm">{contact.name}</span>
                      </label>
                    ))
                  )}
                </div>
              )}
            </div>
            <div>
              <Label htmlFor="rule-sample">Try a sample text</Label>
              <Input
                id="rule-sample"
                value={sample}
                onChange={(event) => setSample(event.target.value)}
                placeholder="Sorry, running late"
              />
              {sample.trim() ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {sampleHit ? "This would send your reply." : "This would not use this reply."}
                </p>
              ) : null}
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button onClick={save}>Save reply</Button>
              <Button variant="ghost" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
