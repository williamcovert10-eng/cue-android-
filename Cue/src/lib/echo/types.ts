export type MatchMode = "any" | "all" | "exact";

export type Contact = {
  id: string;
  name: string;
  phone: string;
};

export type Rule = {
  id: string;
  name: string;
  triggers: string[];
  mode: MatchMode;
  reply: string;
  enabled: boolean;
  contactIds: string[];
  priority: number;
};

export type Message = {
  id: string;
  contactId: string;
  direction: "in" | "out";
  body: string;
  at: number;
  auto: boolean;
  ruleName: string | null;
};

export type DeskData = {
  contacts: Contact[];
  rules: Rule[];
  messages: Message[];
  emojis: string[];
  autoOn: boolean;
  fallbackOn: boolean;
  fallbackReply: string;
};
