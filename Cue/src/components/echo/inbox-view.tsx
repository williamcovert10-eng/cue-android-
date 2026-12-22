import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IncomingDesk } from "@/components/echo/incoming-desk";
import { PersonMark } from "@/components/echo/person";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Message } from "@/lib/echo/types";
import { useEcho } from "@/lib/echo/store";

function Clock({ at }: { at: number }) {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(format(at, "h:mm a"));
  }, [at]);
  return (
    <time dateTime={new Date(at).toISOString()} className="min-h-4 text-xs tabular-nums text-muted-foreground">
      {text}
    </time>
  );
}

function latestMessage(messages: Message[], contactId: string) {
  let found: Message | undefined;
  for (const message of messages) {
    if (message.contactId !== contactId) continue;
    if (!found || message.at >= found.at) found = message;
  }
  return found;
}

export function InboxView({
  contactId,
  onSelect,
  onEditReplies,
}: {
  contactId: string | null;
  onSelect: (id: string | null) => void;
  onEditReplies: () => void;
}) {
  const contacts = useEcho((state) => state.contacts);
  const messages = useEcho((state) => state.messages);
  const [query, setQuery] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  const contact = contacts.find((item) => item.id === contactId) ?? null;
  const needle = query.trim().toLowerCase();
  const visible = contacts
    .filter((item) => {
      if (!needle) return true;
      const last = latestMessage(messages, item.id);
      return (
        item.name.toLowerCase().includes(needle) ||
        item.phone.toLowerCase().includes(needle) ||
        (last?.body.toLowerCase().includes(needle) ?? false)
      );
    })
    .sort((a, b) => {
      const left = latestMessage(messages, a.id)?.at ?? 0;
      const right = latestMessage(messages, b.id)?.at ?? 0;
      if (right !== left) return right - left;
      return a.name.localeCompare(b.name);
    });

  const thread = contact ? messages.filter((message) => message.contactId === contact.id) : [];

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [thread.length, contact?.id]);

  return (
    <section data-open={contact ? "true" : "false"} className="flex h-full min-h-0">
      <div className="inbox-list flex h-full min-h-0 w-full flex-col border-border md:w-80 md:shrink-0 md:border-r">
        <div className="border-b border-border p-4">
          <h2 className="font-display text-2xl leading-tight">Inbox</h2>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Texts you have matched, and the people they belong to.
          </p>
          <Input
            className="mt-3"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search people or texts"
            aria-label="Search inbox"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {visible.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No one matches that search.</p>
          ) : (
            visible.map((item) => {
              const last = latestMessage(messages, item.id);
              const selected = item.id === contact?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left hover:bg-muted ${selected ? "bg-muted" : ""}`}
                >
                  <PersonMark name={item.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-medium">{item.name}</span>
                      {last ? <Clock at={last.at} /> : null}
                    </span>
                    <span className="mt-1 block truncate text-sm text-muted-foreground">
                      {last ? last.body : "No texts yet"}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="inbox-thread flex h-full min-h-0 min-w-0 flex-1 flex-col">
        {contact ? (
          <>
            <div className="flex items-center gap-2 border-b border-border px-3 py-3 md:px-4">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Back to inbox"
                onClick={() => onSelect(null)}
              >
                <ArrowLeft className="size-4" />
              </Button>
              <PersonMark name={contact.name} />
              <div className="min-w-0">
                <h2 className="truncate text-base font-medium">{contact.name}</h2>
                <p className="truncate text-sm text-muted-foreground">{contact.phone}</p>
              </div>
            </div>
            <div ref={scroller} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {thread.length === 0 ? (
                <p className="text-sm text-pretty text-muted-foreground">
                  Nothing here yet. Enter the text they sent and Cue will pick a reply.
                </p>
              ) : (
                thread.map((message) => {
                  const outgoing = message.direction === "out";
                  return (
                    <div key={message.id} className={`msg-enter flex ${outgoing ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-xs ${outgoing ? "items-end" : "items-start"} flex flex-col gap-1`}>
                        <div
                          className={
                            outgoing
                              ? "rounded-lg bg-primary px-3 py-2 text-primary-foreground"
                              : "rounded-lg border border-border bg-card px-3 py-2 text-foreground"
                          }
                        >
                          <p className="text-sm whitespace-pre-wrap break-words">{message.body}</p>
                          {message.auto && message.ruleName ? (
                            <p className={`mt-1 text-xs ${outgoing ? "opacity-70" : "text-muted-foreground"}`}>
                              Automatic · {message.ruleName}
                            </p>
                          ) : null}
                        </div>
                        <Clock at={message.at} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <IncomingDesk contactId={contact.id} layout="thread" onEditReplies={onEditReplies} />
          </>
        ) : (
          <div className="hidden h-full flex-col justify-center px-8 md:flex">
            <h2 className="font-display text-3xl leading-tight">Choose a person</h2>
            <p className="mt-3 max-w-sm text-pretty text-muted-foreground">
              Then enter what they texted. Cue matches it to a reply you wrote, emoji and all.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
