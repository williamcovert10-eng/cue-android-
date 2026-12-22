import { Inbox, Link2, MessageSquare, Users } from "lucide-react";
import { useState } from "react";
import { InboxView } from "@/components/echo/inbox-view";
import { LinkView } from "@/components/echo/link-view";
import { PeopleView } from "@/components/echo/people-view";
import { RulesView } from "@/components/echo/rules-view";
import { Switch } from "@/components/ui/switch";
import { useEcho } from "@/lib/echo/store";
import { startNativeSmsBridge, stopNativeSmsBridge } from "@/lib/native-sms";
import { useEffect } from "react";

type Tab = "inbox" | "replies" | "people" | "link";

const TABS: { id: Tab; label: string; icon: typeof Inbox }[] = [
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "replies", label: "Replies", icon: MessageSquare },
  { id: "people", label: "People", icon: Users },
  { id: "link", label: "Link", icon: Link2 },
];

function AutoToggle() {
  const autoOn = useEcho((state) => state.autoOn);
  const setAutoOn = useEcho((state) => state.setAutoOn);
  const [permissionError, setPermissionError] = useState(false);
  async function changeAuto(on: boolean) {
    setPermissionError(false);
    if (on) {
      try {
        const { isNativeSmsApp, getSmsStatus, requestSmsPermissions } =
          await import("@/lib/native-sms");
        if (isNativeSmsApp()) {
          let status = await getSmsStatus();
          if (!status?.permissions) status = await requestSmsPermissions();
          if (!status?.permissions) {
            setPermissionError(true);
            return;
          }
        }
      } catch {
        setPermissionError(true);
        return;
      }
    }
    setAutoOn(on);
  }
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground" aria-hidden>
        Auto
      </span>
      <Switch checked={autoOn} onCheckedChange={(on) => void changeAuto(on)} label="Automatic replies" />
      {permissionError ? (
        <span className="text-xs text-destructive" role="status">
          Allow SMS permissions before enabling automatic replies.
        </span>
      ) : null}
    </div>
  );
}

export function EchoApp() {
  const [tab, setTab] = useState<Tab>("inbox");
  const [contactId, setContactId] = useState<string | null>(null);
  const [smsBridgeError, setSmsBridgeError] = useState(false);

  useEffect(() => {
    void startNativeSmsBridge().catch(() => setSmsBridgeError(true));
    return () => {
      void stopNativeSmsBridge();
    };
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-border md:flex">
        <div className="px-4 pt-6">
          <h1 className="font-display text-4xl leading-none tracking-tight">Cue</h1>
          <p className="mt-2 text-sm text-pretty text-muted-foreground">Replies for the texts you get.</p>
        </div>
        <nav className="mt-6 flex flex-col gap-1 px-3" aria-label="Sections">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`press flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium ${active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                <Icon className="size-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-border p-4">
          <AutoToggle />
          <p className="mt-2 text-xs text-muted-foreground">
            Sends a matched reply when you ask Cue to check a message.
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border px-4 md:hidden">
          <h1 className="font-display text-3xl leading-none">Cue</h1>
          <AutoToggle />
        </header>
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {smsBridgeError ? (
            <p className="border-b border-border bg-card px-4 py-2 text-sm text-destructive" role="alert">
              Cue could not load incoming Android texts. Check SMS access on the Link page.
            </p>
          ) : null}
          <div className="min-h-0 flex-1 overflow-hidden">
            {tab === "inbox" ? (
              <InboxView
                contactId={contactId}
                onSelect={setContactId}
                onEditReplies={() => setTab("replies")}
              />
            ) : null}
            {tab === "replies" ? <RulesView /> : null}
            {tab === "people" ? (
              <PeopleView
                onOpenThread={(id) => {
                  setContactId(id);
                  setTab("inbox");
                }}
              />
            ) : null}
            {tab === "link" ? (
              <LinkView onEditReplies={() => setTab("replies")} onOpenPeople={() => setTab("people")} />
            ) : null}
          </div>
        </main>
        <nav className="grid grid-cols-4 border-t border-border pb-safe md:hidden" aria-label="Sections">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`press flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium ${active ? "text-foreground" : "text-muted-foreground"}`}
              >
                <Icon className="size-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
