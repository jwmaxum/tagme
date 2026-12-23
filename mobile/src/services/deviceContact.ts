import type { ExchangedCard, PaperCard } from "./exchange";

type Card = ExchangedCard | PaperCard;
type Identity = {
  phones?: { number?: string }[];
  emails?: { address?: string }[];
};

export type SaveOutcome = "done" | "existing" | "permission" | "error";
export interface DeviceBook {
  requestAccess: () => Promise<boolean>;
  count: () => Promise<number>;
  read: (offset: number, limit: number) => Promise<Identity[]>;
  create: (contact: ReturnType<typeof deviceFields>) => Promise<{id: string}>;
}

export function deviceFields(card: Card) {
  return {
    givenName: card.name,
    nickname: card.alternateName || undefined,
    company: card.company || undefined,
    department: card.department || undefined,
    jobTitle: card.title || undefined,
    phones: card.phone ? [{ label: "work", number: card.phone }] : [],
    emails: card.email ? [{ label: "work", address: card.email }] : [],
    addresses: card.address ? [{ label: "work", street: card.address }] : [],
    urlAddresses: card.website && /^https?:\/\/[^\s/@?#]+(?:[/?#][^\s]*)?$/i.test(card.website)
      ? [{ label: "work", url: card.website }] : [],
  };
}

function numberKey(value = "") {
  const digits = value.normalize("NFKC")
    .replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 15)).replace(/\D/g, "");
  return digits.replace(/^(?:00)?820?(?=(?:1[016-9]|2|[3-6]\d|70)\d{7,8}$)/, "0");
}

async function nativeBook(): Promise<DeviceBook> {
  const { Contact, ContactField, requestPermissionsAsync } = await import("expo-contacts");
  return {
    async requestAccess() {
      const result = await requestPermissionsAsync();
      // A limited set cannot be searched reliably for duplicates.
      return result.granted && (!result.accessPrivileges || result.accessPrivileges === "all");
    },
    count: () => Contact.getCount(),
    read: (offset, limit) => Contact.getAllDetails([ContactField.PHONES, ContactField.EMAILS] as const, { offset, limit }),
    create: record => Contact.create(record),
  };
}

// Serialize the read and insert even across repeated taps on different screens.
// No device contacts are logged, retained, or transferred to the backend.
let pending = Promise.resolve();
export function saveDeviceContact(card: Card, open = nativeBook): Promise<SaveOutcome> {
  const write = pending.then(async (): Promise<SaveOutcome> => {
    try {
      const book = await open();
      if (!await book.requestAccess()) return "permission";
      const phone = numberKey(card.phone);
      const email = card.email.trim().toLowerCase();
      if (!phone && !email) return "error";
      const size = await book.count();
      const limit = 250;
      for (let offset = 0; offset < size; offset += limit) {
        const batch = await book.read(offset, limit);
        if (batch.some(person =>
          (phone && person.phones?.some(item => numberKey(item.number) === phone))
          || (email && person.emails?.some(item => item.address?.trim().toLowerCase() === email))
        )) return "existing";
        if (batch.length < Math.min(limit, size - offset)) return "error";
      }
      const saved = await book.create(deviceFields(card));
      return saved?.id ? "done" : "error";
    } catch {
      return "error";
    }
  });
  pending = write.then(() => {});
  return write;
}
