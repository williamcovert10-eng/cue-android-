import { create } from "zustand";
import { persist } from "zustand/middleware";
import { phoneKey } from "@/lib/echo/parse-contacts";
import { seedData } from "@/lib/echo/seed";
import type { Contact, DeskData, Message, Rule } from "@/lib/echo/types";

type NewMessage = {
  id?: string;
  contactId: string;
  direction: "in" | "out";
  body: string;
  at?: number;
  auto?: boolean;
  ruleName?: string | null;
};

type EchoState = DeskData & {
  addMessage: (input: NewMessage) => string;
  saveRule: (rule: Rule) => void;
  removeRule: (id: string) => void;
  moveRule: (id: string, direction: -1 | 1) => void;
  setRuleEnabled: (id: string, enabled: boolean) => void;
  addContact: (input: { name: string; phone: string }) => { ok: true } | { ok: false; error: string };
  addContacts: (people: { name: string; phone: string }[]) => { added: number; skipped: number };
  updateContact: (contact: Contact) => { ok: true } | { ok: false; error: string };
  removeContact: (id: string) => void;
  addEmoji: (symbol: string) => void;
  removeEmoji: (symbol: string) => void;
  setAutoOn: (on: boolean) => void;
  setFallbackOn: (on: boolean) => void;
  setFallbackReply: (reply: string) => void;
  restoreSample: () => void;
};

function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

export const useEcho = create<EchoState>()(
  persist(
    (set, get) => ({
      ...seedData(),
      addMessage: (input) => {
        const id = input.id ?? newId("m");
        const message: Message = {
          id,
          contactId: input.contactId,
          direction: input.direction,
          body: input.body,
          at: input.at ?? Date.now(),
          auto: Boolean(input.auto),
          ruleName: input.ruleName ?? null,
        };
        set((state) => ({ messages: [...state.messages, message] }));
        return id;
      },
      saveRule: (rule) =>
        set((state) => {
          const exists = state.rules.some((item) => item.id === rule.id);
          const rules = exists
            ? state.rules.map((item) => (item.id === rule.id ? rule : item))
            : [...state.rules, { ...rule, priority: state.rules.length }];
          return { rules };
        }),
      removeRule: (id) =>
        set((state) => ({
          rules: state.rules
            .filter((rule) => rule.id !== id)
            .sort((a, b) => a.priority - b.priority)
            .map((rule, index) => ({ ...rule, priority: index })),
        })),
      moveRule: (id, direction) =>
        set((state) => {
          const ordered = [...state.rules].sort((a, b) => a.priority - b.priority);
          const index = ordered.findIndex((rule) => rule.id === id);
          const next = index + direction;
          if (index < 0 || next < 0 || next >= ordered.length) return state;
          const current = ordered[index];
          const neighbor = ordered[next];
          if (!current || !neighbor) return state;
          ordered[index] = neighbor;
          ordered[next] = current;
          return { rules: ordered.map((rule, priority) => ({ ...rule, priority })) };
        }),
      setRuleEnabled: (id, enabled) =>
        set((state) => ({
          rules: state.rules.map((rule) => (rule.id === id ? { ...rule, enabled } : rule)),
        })),
      addContact: (input) => {
        const name = input.name.trim();
        const phone = input.phone.trim();
        const key = phoneKey(phone);
        if (!name) return { ok: false, error: "Add a name." };
        if (!key) return { ok: false, error: "Add a real phone number." };
        if (get().contacts.some((contact) => phoneKey(contact.phone) === key)) {
          return { ok: false, error: "That number is already linked." };
        }
        set((state) => ({
          contacts: [...state.contacts, { id: newId("c"), name: name.slice(0, 80), phone }],
        }));
        return { ok: true };
      },
      addContacts: (people) => {
        let added = 0;
        let skipped = 0;
        set((state) => {
          const contacts = [...state.contacts];
          const seen = new Set(contacts.map((contact) => phoneKey(contact.phone)));
          for (const person of people) {
            const key = phoneKey(person.phone);
            const name = person.name.trim();
            if (!name || !key || seen.has(key)) {
              skipped += 1;
              continue;
            }
            seen.add(key);
            contacts.push({ id: newId("c"), name: name.slice(0, 80), phone: person.phone.trim() });
            added += 1;
          }
          return { contacts };
        });
        return { added, skipped };
      },
      updateContact: (contact) => {
        const name = contact.name.trim();
        const phone = contact.phone.trim();
        const key = phoneKey(phone);
        if (!name) return { ok: false, error: "Add a name." };
        if (!key) return { ok: false, error: "Add a real phone number." };
        if (
          get().contacts.some(
            (item) => item.id !== contact.id && phoneKey(item.phone) === key,
          )
        ) {
          return { ok: false, error: "That number is already linked." };
        }
        set((state) => ({
          contacts: state.contacts.map((item) =>
            item.id === contact.id ? { ...item, name: name.slice(0, 80), phone } : item,
          ),
        }));
        return { ok: true };
      },
      removeContact: (id) =>
        set((state) => ({
          contacts: state.contacts.filter((contact) => contact.id !== id),
          messages: state.messages.filter((message) => message.contactId !== id),
          rules: state.rules.map((rule) => ({
            ...rule,
            contactIds: rule.contactIds.filter((contactId) => contactId !== id),
          })),
        })),
      addEmoji: (symbol) =>
        set((state) => {
          if (!symbol || state.emojis.includes(symbol) || state.emojis.length >= 40) return state;
          return { emojis: [...state.emojis, symbol] };
        }),
      removeEmoji: (symbol) =>
        set((state) => ({ emojis: state.emojis.filter((item) => item !== symbol) })),
      setAutoOn: (autoOn) => set({ autoOn }),
      setFallbackOn: (fallbackOn) => set({ fallbackOn }),
      setFallbackReply: (fallbackReply) => set({ fallbackReply }),
      restoreSample: () => set(seedData()),
    }),
    {
      name: "cue-desk",
      version: 2,
      // Older previews stored autoOn=true by default. Reset that legacy value
      // once on upgrade so automation can never silently carry forward.
      migrate: (persistedState) => ({
        ...seedData(),
        ...(persistedState as Partial<DeskData>),
        autoOn: false,
      }),
      skipHydration: true,
      partialize: (state) => ({
        contacts: state.contacts,
        rules: state.rules,
        messages: state.messages,
        emojis: state.emojis,
        autoOn: state.autoOn,
        fallbackOn: state.fallbackOn,
        fallbackReply: state.fallbackReply,
      }),
    },
  ),
);
