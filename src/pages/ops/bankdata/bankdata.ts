import {BankClass, BankRow, BulkCommunity} from "../../../services/bulkchange.service";
import {csvCell} from "../bulkchange/csv";
import {num} from "../bulkchange/PreviewTable";
import type {ErrorTexts} from "../bulkchange/texts";

// Texts and the CSV of "Bankdaten übernehmen" (konzept-bankdaten-plattform-gemeinschaft.md).

// The only community the page works on: the platform community VFEEG (backend accepts only this tenant).
export const PLATFORM = {tenant: "RC000000", name: "VFEEG"};

// "1 Mitglied", "2 Mitglieder"
export const members = (n: number) => n === 1 ? "1 Mitglied" : `${num(n)} Mitglieder`;

const CLASS_TEXTS: Record<BankClass, string> = {
  CHANGED: "wird übernommen",
  UNCHANGED_TARGET: "schon gleich",
  NO_ACCOUNT: "bleibt – Gemeinschaft hat kein Konto",
  NOT_MATCHABLE: "nicht zuordenbar",
};

const REASON_TEXTS: Record<string, string> = {
  NO_METER: "kein aktiver Zählpunkt",
  NO_NAME: "Zählpunkt ohne Namen",
  NO_COMMUNITY: "keine Gemeinschaft mit diesem Namen",
  AMBIGUOUS: "mehrere Gemeinschaften mit diesem Namen",
  DUPLICATE: "mehrere Mitglieder für dieselbe Gemeinschaft",
  METERS_DIFFER: "Zählpunkte nennen verschiedene Gemeinschaften",
  PLATFORM: "die Plattform-Gemeinschaft selbst",
};

const FIELD_TEXTS: Record<string, string> = {IBAN: "Kontonummer", OWNER: "Kontoinhaber", BANK_NAME: "Bank"};

export const DIRECT_DEBIT_TEXT = "Mitglied zahlt per Lastschrift: neue Kontonummer = Mandat ändern (Referenz bleibt)";

// The result of a row as the page shows it: what changes, or why nothing does.
export function resultText(r: BankRow): string {
  if (r.class === "CHANGED") return `${CLASS_TEXTS.CHANGED} (${r.fields.map(f => FIELD_TEXTS[f] ?? f).join(", ")})`;
  if (r.class === "NOT_MATCHABLE") return `${CLASS_TEXTS.NOT_MATCHABLE}: ${REASON_TEXTS[r.reason ?? ""] ?? "unbekannter Grund"}`;
  if (r.class === "NO_ACCOUNT" && r.reason === "INVALID_IBAN") return "bleibt – Gemeinschaft hat kein gültiges Konto";
  return CLASS_TEXTS[r.class] ?? r.class;
}

export const communityText = (c: BulkCommunity | null) => c ? `${c.name} · ${c.tenant} · ${c.rcNumber}` : "";

// "AT61 … 3201 → AT48 … 5864"; a member or community without IBAN shows "—" or "(leer)"
export function ibanText(r: BankRow): string {
  if (r.class === "NOT_MATCHABLE") return r.oldText || "—";
  return `${r.oldText || "—"} → ${r.newText || "(leer)"}`;
}

// Download of the members to ask about: "kein Konto" and "nicht zuordenbar", without IBANs; UTF-8 with BOM, ";",
// cells as the bulk change's CSV (quoted, formulas defused).
export function followUpCsv(rows: BankRow[]): string {
  const header = ["Mitgliedsnummer", "Mitglied", "Zählpunkt-Name", "Gemeinschaft", "Grund"];
  const lines = rows.filter(r => r.class === "NO_ACCOUNT" || r.class === "NOT_MATCHABLE")
    .map(r => [r.participantNumber, r.name, r.meterName, communityText(r.community), resultText(r)]);
  return "﻿" + [header, ...lines].map(l => l.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

export const followUpFileName = (tenant: string, date: string) => `bankdaten-${tenant}-nachfragen-${date}.csv`;

// The error texts of this page: as the bulk change's (describeError), in this page's words, without the server's text.
export const BANK_ERROR_TEXTS: ErrorTexts = {
  failed: "Die Bankdaten wurden nicht übernommen; es wurde nichts geändert (500). Bitte später erneut versuchen.",
  unclear: "Ob die Bankdaten übernommen wurden, ist unklar",
  noUserName: "Im Anmelde-Token fehlt der Benutzername; die Bankdaten werden nicht übernommen (403).",
  noRole: "Keine Berechtigung (403). Die Seite setzt die Realm-Rolle „superuser“ voraus; nach einer neuen Zuweisung "
    + "einmal ab- und anmelden.",
  busy: "Für diese Gemeinschaft läuft gerade eine andere Änderung (409). Nichts geändert; bitte gleich noch einmal "
    + "versuchen.",
  tooMany: "Zu viele Zeilen für einen Lauf (413). Nichts geändert.",
  stale: "Vorschau veraltet (400). Nichts geändert; bitte die Vorschau neu berechnen.",
  duplicate: "Vorschau veraltet (400). Nichts geändert; bitte die Vorschau neu berechnen.",
  invalid: "Die Anfrage ist ungültig (400). Nichts geändert",
  serverText: false,
};
