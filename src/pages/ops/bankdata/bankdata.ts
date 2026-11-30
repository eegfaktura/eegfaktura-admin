import {BankClass, BankRow, BulkChangeError, BulkCommunity} from "../../../services/bulkchange.service";
import {csvCell} from "../bulkchange/csv";
import {num} from "../bulkchange/PreviewTable";
import type {BulkOperation, ErrorView} from "../bulkchange/texts";

// Texts and the CSV of "Bankdaten übernehmen" (konzept-bankdaten-plattform-gemeinschaft.md).

// The platform community the page is for: VFEEG, RC000000.
export const PLATFORM_RC = "RC000000";

// The platform community of the list: by tenant first, by RC number second.
export const platformOf = (list: BulkCommunity[]): BulkCommunity | undefined => {
  const key = (s: string) => s.trim().toUpperCase();
  return list.find(c => key(c.tenant) === PLATFORM_RC) ?? list.find(c => key(c.rcNumber) === PLATFORM_RC);
};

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

// A failed call as the support reads it on this page: like the bulk change's describeError, in this page's words.
export function describeBankError(e: unknown, op: BulkOperation): ErrorView {
  const err = e instanceof BulkChangeError ? e : new BulkChangeError(0, 0, "");
  const view = (text: string, reloadPreview = false) => ({text, reloadPreview});
  if (err.status === 0 || err.status >= 500) {
    if (op === "apply" && err.code === 6105) {
      return view("Die Bankdaten wurden nicht übernommen; es wurde nichts geändert (500). Bitte später erneut versuchen.");
    }
    if (op === "apply") {
      return view("Ob die Bankdaten übernommen wurden, ist unklar"
        + (err.status ? ` (${err.status})` : " (keine Antwort vom Server)")
        + ". Bitte die Vorschau neu berechnen und prüfen, was schon geändert ist.", true);
    }
    return view(`Der Server konnte die Anfrage nicht verarbeiten (${err.status || "keine Antwort"}); `
      + "bitte später erneut versuchen.");
  }
  switch (err.status) {
    case 401:
      return view("Nicht angemeldet oder Sitzung abgelaufen (401). Bitte neu anmelden.");
    case 403:
      return err.code === 6106
        ? view("Im Anmelde-Token fehlt der Benutzername; die Bankdaten werden nicht übernommen (403).")
        : view("Keine Berechtigung (403). Die Seite setzt die Realm-Rolle „superuser“ voraus; nach einer neuen "
          + "Zuweisung einmal ab- und anmelden.");
    case 404:
      return view("Die Gemeinschaft ist unbekannt (404). Bitte die Liste neu laden.");
    case 409:
      return view("Für diese Gemeinschaft läuft gerade eine andere Änderung (409). Nichts geändert; bitte gleich "
        + "noch einmal versuchen.");
    case 413:
      return view("Zu viele Zeilen für einen Lauf (413). Nichts geändert.");
    case 400:
      if (err.code === 6102 || err.code === 6101) {
        return view("Vorschau veraltet (400). Nichts geändert; bitte die Vorschau neu berechnen.", true);
      }
      return view("Die Anfrage ist ungültig (400). Nichts geändert.");
  }
  return view(`Anfrage fehlgeschlagen (${err.status}).`);
}
