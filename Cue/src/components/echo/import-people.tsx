import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { pickDeviceContacts } from "@/lib/echo/phone";
import { parseContacts } from "@/lib/echo/parse-contacts";
import { useEcho } from "@/lib/echo/store";

export function ImportPeople() {
  const addContacts = useEcho((state) => state.addContacts);
  const inputRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const parsed = parseContacts(text);
    if (parsed.error || parsed.people.length === 0) {
      setNote(parsed.error ?? "No contacts found.");
      return;
    }
    const result = addContacts(parsed.people);
    setNote(`Linked ${result.added}. Skipped ${result.skipped} already here or incomplete.`);
  }

  async function fromPhone() {
    const result = await pickDeviceContacts();
    if (result.unsupported) {
      setNote("This browser cannot open the phone's contacts. Import a vCard or CSV instead.");
      return;
    }
    if (result.cancelled) {
      setNote("Contact access was dismissed.");
      return;
    }
    if (result.people.length === 0) {
      setNote("No names with phone numbers were selected.");
      return;
    }
    const added = addContacts(result.people);
    setNote(`Linked ${added.added}. Skipped ${added.skipped}.`);
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => inputRef.current?.click()}>
          Import file
        </Button>
        <Button variant="secondary" onClick={() => void fromPhone()}>
          Use phone contacts
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".vcf,.vcard,.csv,text/vcard,text/csv,text/plain"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void onFile(file);
          }}
        />
      </div>
      {note ? <p className="mt-2 text-sm text-muted-foreground">{note}</p> : null}
    </div>
  );
}
