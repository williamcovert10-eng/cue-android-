import { useEffect, useState } from "react";
import { ImportPeople } from "@/components/echo/import-people";
import { IncomingDesk } from "@/components/echo/incoming-desk";
import { Button } from "@/components/ui/button";
import { useEcho } from "@/lib/echo/store";
import {
  getSmsStatus,
  isNativeSmsApp,
  requestSmsPermissions,
} from "@/lib/native-sms";

export function LinkView({
  onEditReplies,
  onOpenPeople,
}: {
  onEditReplies: () => void;
  onOpenPeople: () => void;
}) {
  const contacts = useEcho((state) => state.contacts);
  const rules = useEcho((state) => state.rules);
  const autoOn = useEcho((state) => state.autoOn);
  const restoreSample = useEcho((state) => state.restoreSample);
  const [chosen, setChosen] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [smsStatus, setSmsStatus] = useState<{
    defaultSmsApp: boolean;
    permissions: boolean;
  } | null>(null);
  const [smsError, setSmsError] = useState<string | null>(null);

  useEffect(() => {
    if (!isNativeSmsApp()) return;
    void getSmsStatus()
      .then(setSmsStatus)
      .catch(() => setSmsError("Could not check Android SMS permissions."));
  }, []);

  async function prepareSms() {
    setSmsError(null);
    try {
      let status = await getSmsStatus();
      if (!status?.permissions) status = await requestSmsPermissions();
      setSmsStatus(status);
      if (!status?.permissions) {
        setSmsError("Allow SMS permissions in Android settings to receive and send texts with Cue.");
      }
    } catch {
      setSmsError("Could not enable SMS. Check Cue's permissions in Android settings and try again.");
    }
  }

  const contactId =
    chosen && contacts.some((contact) => contact.id === chosen) ? chosen : (contacts[0]?.id ?? null);
  const enabled = rules.filter((rule) => rule.enabled).length;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <div>
          <h2 className="font-display text-2xl leading-tight">Link</h2>
          <p className="mt-2 max-w-xl text-pretty text-muted-foreground">
            Cue keeps your people and replies on this device. Bring in a text they sent, and Cue prepares the reply. Open in Messages fills their number and your text so you can send it from your phone.
          </p>
        </div>

        <ol className="grid gap-3 sm:grid-cols-3">
          <li className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">1 · People</p>
            <p className="mt-2 font-medium tabular-nums">{contacts.length} linked</p>
          </li>
          <li className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">2 · Replies</p>
            <p className="mt-2 font-medium tabular-nums">{enabled} turned on</p>
          </li>
          <li className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">3 · Auto</p>
            <p className="mt-2 font-medium">{autoOn ? "On" : "Off"}</p>
          </li>
        </ol>

        <section className="rounded-xl border border-border p-4">
          <h3 className="text-base font-medium">Android SMS</h3>
          {isNativeSmsApp() ? (
            <>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">
                {smsStatus?.permissions ? "SMS permissions enabled." : "SMS permissions are not enabled."}
                {" "}
                {smsStatus?.defaultSmsApp
                  ? "Cue is the default SMS app."
                  : "Keep your current Messages app as default; Cue handles text SMS only, not MMS."}
              </p>
              {smsError ? <p className="mt-2 text-sm text-destructive">{smsError}</p> : null}
              <Button className="mt-3" variant="secondary" onClick={() => void prepareSms()}>
                Enable SMS
              </Button>
            </>
          ) : (
            <p className="mt-1 text-sm text-pretty text-muted-foreground">
              Direct text SMS is available only in the Android app. MMS is not supported.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-border p-4">
          <h3 className="text-base font-medium">Contacts</h3>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            A site cannot read your phone book by itself. Import a file, or use phone contacts on browsers that allow it.
          </p>
          <div className="mt-3">
            <ImportPeople />
          </div>
          <Button className="mt-3" variant="ghost" onClick={onOpenPeople}>
            Manage people
          </Button>
        </section>

        <section className="overflow-hidden rounded-xl border border-border">
          <div className="p-4">
            <h3 className="text-base font-medium">A text that just arrived</h3>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">
              Paste it here. If the first line is their name, Cue will pick that person.
            </p>
            {contacts.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Add a person before matching a text.</p>
            ) : (
              <label className="mt-3 block text-sm font-medium">
                Person
                <select
                  className="field mt-2"
                  value={contactId ?? ""}
                  onChange={(event) => setChosen(event.target.value)}
                >
                  {contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {contactId ? (
            <IncomingDesk
              contactId={contactId}
              layout="desk"
              onEditReplies={onEditReplies}
              onRecognizeContact={setChosen}
            />
          ) : null}
        </section>

        <section className="pb-8">
          <h3 className="text-base font-medium">Sample desk</h3>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Put back the sample people, replies, and texts. This replaces what is saved on this device.
          </p>
          {confirmReset ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  restoreSample();
                  setChosen(null);
                  setConfirmReset(false);
                }}
              >
                Restore sample
              </Button>
              <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button className="mt-3" variant="secondary" onClick={() => setConfirmReset(true)}>
              Restore sample
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}
