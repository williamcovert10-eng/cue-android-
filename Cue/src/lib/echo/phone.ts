import { phoneKey, type ParsedPerson } from "@/lib/echo/parse-contacts";

type DeviceContact = { name?: string[]; tel?: string[] };

export async function pickDeviceContacts(): Promise<{
  people: ParsedPerson[];
  unsupported: boolean;
  cancelled: boolean;
}> {
  const contacts = (
    navigator as Navigator & {
      contacts?: {
        select: (props: string[], opts: { multiple: boolean }) => Promise<DeviceContact[]>;
      };
    }
  ).contacts;

  if (!contacts?.select) return { people: [], unsupported: true, cancelled: false };

  try {
    const rows = await contacts.select(["name", "tel"], { multiple: true });
    const people = rows.flatMap((row) => {
      const name = row.name?.[0]?.trim() ?? "";
      const phone = row.tel?.[0]?.trim() ?? "";
      if (!name || phoneKey(phone).length < 7) return [];
      return [{ name: name.slice(0, 80), phone: phone.slice(0, 32) }];
    });
    return { people, unsupported: false, cancelled: false };
  } catch {
    return { people: [], unsupported: false, cancelled: true };
  }
}

export function openInMessages(phone: string, body: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  if (!phoneKey(phone)) return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const href = `sms:${digits}${ios ? "&" : "?"}body=${encodeURIComponent(body)}`;
  window.location.assign(href);
  return true;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
