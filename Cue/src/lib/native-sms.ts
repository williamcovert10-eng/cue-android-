import { Capacitor, registerPlugin } from "@capacitor/core";
import { phoneKey } from "@/lib/echo/parse-contacts";
import { useEcho } from "@/lib/echo/store";
import type { PluginListenerHandle } from "@capacitor/core";

type SmsStatus = {
  defaultSmsApp: boolean;
  permissions: boolean;
};

type InboundSms = {
  address: string;
  body: string;
  receivedAt: number;
  nativeId?: string;
};

type CueSmsPlugin = {
  status(): Promise<SmsStatus>;
  requestPermissions(): Promise<SmsStatus>;
  sendText(options: { address: string; body: string }): Promise<{ sent: boolean }>;
  getInbox(): Promise<{ messages: InboundSms[] }>;
  addListener(
    eventName: "smsReceived",
    listener: (message: InboundSms) => void,
  ): Promise<PluginListenerHandle>;
};

const CueSms = registerPlugin<CueSmsPlugin>("CueSms");

export function isNativeSmsApp() {
  return Capacitor.isNativePlatform();
}

export async function getSmsStatus(): Promise<SmsStatus | null> {
  if (!isNativeSmsApp()) return null;
  return CueSms.status();
}

export async function requestSmsPermissions(): Promise<SmsStatus | null> {
  if (!isNativeSmsApp()) return null;
  return CueSms.requestPermissions();
}

export async function sendNativeSms(address: string, body: string): Promise<boolean> {
  if (!isNativeSmsApp()) return false;
  const status = await getSmsStatus();
  if (!status?.permissions) throw new Error("SMS permissions are not enabled.");
  await CueSms.sendText({ address, body });
  return true;
}

export async function syncNativeInbox() {
  if (!isNativeSmsApp()) return;
  const data = await CueSms.getInbox();
  for (const inbound of data.messages ?? []) receiveNativeSms(inbound);
}

let listenerHandle: PluginListenerHandle | null = null;

export async function startNativeSmsBridge() {
  if (!isNativeSmsApp() || listenerHandle) return;
  const handle = await CueSms.addListener("smsReceived", receiveNativeSms);
  listenerHandle = handle;
  try {
    await syncNativeInbox();
  } catch (error) {
    await handle.remove();
    listenerHandle = null;
    throw error;
  }
}

export async function stopNativeSmsBridge() {
  if (listenerHandle) {
    await listenerHandle.remove();
    listenerHandle = null;
  }
}

function receiveNativeSms(inbound: InboundSms) {
  const state = useEcho.getState();
  const key = phoneKey(inbound.address);
  if (!key) return;

  let contact = state.contacts.find((item) => phoneKey(item.phone) === key);
  if (!contact) {
    const name = `Unknown ${inbound.address}`;
    const result = state.addContact({ name, phone: inbound.address });
    if (!result.ok) return;
    contact = useEcho.getState().contacts.find((item) => phoneKey(item.phone) === key);
  }
  if (!contact) return;

  const at = Number.isFinite(inbound.receivedAt) ? inbound.receivedAt : Date.now();
  const alreadyStored = useEcho.getState().messages.some(
    (message) =>
      message.direction === "in" &&
      message.contactId === contact?.id &&
      message.at === at &&
      message.body === inbound.body,
  );
  if (alreadyStored) return;

  useEcho.getState().addMessage({
    id: inbound.nativeId ? `sms:${inbound.nativeId}` : undefined,
    contactId: contact.id,
    direction: "in",
    body: inbound.body,
    at,
    auto: false,
  });
}
