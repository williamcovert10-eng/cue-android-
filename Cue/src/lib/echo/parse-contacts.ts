export type ParsedPerson = { name: string; phone: string };

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index] ?? "";
    if (quoted) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function digits(phone: string) {
  return phone.replace(/\D/g, "");
}

function usable(name: string, phone: string): ParsedPerson | null {
  const cleanName = name.replace(/\s+/g, " ").trim();
  const cleanPhone = phone.replace(/[^\d+\s().-]/g, "").trim();
  if (!cleanName || digits(cleanPhone).length < 7) return null;
  return { name: cleanName.slice(0, 80), phone: cleanPhone.slice(0, 32) };
}

function parseCsv(raw: string): ParsedPerson[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const table = lines.map(splitCsvLine);
  const header = table[0]?.map((cell) => cell.toLowerCase()) ?? [];
  const nameIndex = header.findIndex((cell) => /name|full/.test(cell));
  const phoneIndex = header.findIndex((cell) => /phone|mobile|tel|cell/.test(cell));
  const hasHeader = nameIndex >= 0 && phoneIndex >= 0;
  const rows = hasHeader ? table.slice(1) : table;

  const people: ParsedPerson[] = [];
  for (const row of rows) {
    const name = hasHeader ? (row[nameIndex] ?? "") : (row[0] ?? "");
    const phone = hasHeader ? (row[phoneIndex] ?? "") : (row[1] ?? "");
    const person = usable(name, phone);
    if (person) people.push(person);
  }
  return people;
}

function unfold(card: string) {
  return card.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
}

function field(card: string, name: string) {
  const match = card.match(new RegExp(`^${name}(?:;[^:\\n]*)?:(.*)$`, "im"));
  return match?.[1]?.trim().replace(/\\n/g, " ").replace(/\\,/g, ",") ?? "";
}

function nameFromCard(card: string) {
  const formatted = field(card, "FN");
  if (formatted) return formatted;
  const structured = field(card, "N");
  const [last, first] = structured.split(";");
  return [first, last].filter(Boolean).join(" ").trim();
}

function parseVcards(raw: string): ParsedPerson[] {
  const blocks = raw.split(/BEGIN:VCARD/i).slice(1);
  const people: ParsedPerson[] = [];
  for (const block of blocks) {
    const card = unfold(block);
    const name = nameFromCard(card);
    const phone = field(card, "TEL");
    const person = usable(name, phone);
    if (person) people.push(person);
  }
  return people;
}

export function parseContacts(text: string): { people: ParsedPerson[]; error: string | null } {
  const raw = text.replace(/^\uFEFF/, "").trim();
  if (!raw) return { people: [], error: "That file is empty." };

  const people = /BEGIN:VCARD/i.test(raw) ? parseVcards(raw) : parseCsv(raw);
  if (people.length === 0) {
    return {
      people: [],
      error: "No names and numbers found. Use a vCard, or a CSV with name and phone columns.",
    };
  }
  return { people, error: null };
}

export function phoneKey(phone: string) {
  const only = digits(phone);
  if (only.length < 7) return "";
  return only.length > 10 ? only.slice(-10) : only;
}
