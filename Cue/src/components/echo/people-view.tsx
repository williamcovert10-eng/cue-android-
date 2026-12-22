import { useState } from "react";
import { ImportPeople } from "@/components/echo/import-people";
import { PersonMark } from "@/components/echo/person";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEcho } from "@/lib/echo/store";

export function PeopleView({ onOpenThread }: { onOpenThread: (id: string) => void }) {
  const contacts = useEcho((state) => state.contacts);
  const messages = useEcho((state) => state.messages);
  const addContact = useEcho((state) => state.addContact);
  const updateContact = useEcho((state) => state.updateContact);
  const removeContact = useEcho((state) => state.removeContact);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const visible = contacts
    .filter(
      (contact) =>
        !needle ||
        contact.name.toLowerCase().includes(needle) ||
        contact.phone.toLowerCase().includes(needle),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  function add() {
    const result = addContact({ name, phone });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setName("");
    setPhone("");
    setError("");
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <div>
          <h2 className="font-display text-2xl leading-tight">People</h2>
          <p className="mt-1 max-w-lg text-sm text-pretty text-muted-foreground">
            Link the people you text. Import a file, or pull contacts from this phone when the browser allows it.
          </p>
        </div>

        <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="text-base font-medium">Add someone</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="person-name">Name</Label>
              <Input id="person-name" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="person-phone">Phone</Label>
              <Input
                id="person-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+1 415 555 0100"
              />
            </div>
          </div>
          {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
          <Button className="mt-3" onClick={add}>
            Add person
          </Button>
          <div className="mt-4 border-t border-border pt-4">
            <p className="mb-2 text-sm text-muted-foreground">CSV with name and phone columns, or a vCard.</p>
            <ImportPeople />
          </div>
        </section>

        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search people"
          aria-label="Search people"
        />

        <div className="flex flex-col gap-3">
          {visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">No people yet.</p>
          ) : (
            visible.map((contact) => {
              const count = messages.filter((message) => message.contactId === contact.id).length;
              const open = editing === contact.id;
              return (
                <article key={contact.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <PersonMark name={contact.name} />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-medium">{contact.name}</h3>
                      <p className="truncate text-sm text-muted-foreground">{contact.phone}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">{count} texts</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => onOpenThread(contact.id)}>
                      Open thread
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditing(open ? null : contact.id);
                        setEditName(contact.name);
                        setEditPhone(contact.phone);
                        setEditError("");
                      }}
                    >
                      {open ? "Close" : "Edit"}
                    </Button>
                    {pendingDelete === contact.id ? (
                      <Button size="sm" variant="secondary" onClick={() => removeContact(contact.id)}>
                        Confirm remove
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setPendingDelete(contact.id)}>
                        Remove
                      </Button>
                    )}
                  </div>
                  {open ? (
                    <div className="mt-3 grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
                      <Input value={editName} aria-label="Edit name" onChange={(event) => setEditName(event.target.value)} />
                      <Input
                        value={editPhone}
                        aria-label="Edit phone"
                        onChange={(event) => setEditPhone(event.target.value)}
                      />
                      {editError ? <p className="text-sm text-destructive sm:col-span-2">{editError}</p> : null}
                      <Button
                        className="sm:col-span-2"
                        onClick={() => {
                          const result = updateContact({ ...contact, name: editName, phone: editPhone });
                          if (!result.ok) {
                            setEditError(result.error);
                            return;
                          }
                          setEditing(null);
                        }}
                      >
                        Save person
                      </Button>
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
