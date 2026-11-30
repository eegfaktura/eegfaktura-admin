import {BankClass, BankRow, BulkCommunity} from "../../../services/bulkchange.service";
import {csvCell} from "../bulkchange/csv";

// Texts and the CSV of "Bankdaten übernehmen" (konzept-bankdaten-plattform-gemeinschaft.md).

// The platform community the page starts with: VFEEG, RC000000.
export const PLATFORM_RC = "RC000000";
export const isPlatform = (c: BulkCommunity) =>
  c.rcNumber.trim().toUpperCase() === PLATFORM_RC || c.tenant.trim().toUpperCase() === PLATFORM_RC;

export const CLASS_TEXTS: Record<BankClass, string> = {
  CHANGED: "wird übernommen",
  UNCHANGED_TARGET: "schon gleich",
  NO_ACCOUNT: "bleibt – Gemeinschaft hat kein Konto",
  NOT_MATCHABLE: "nicht zuordenbar",
};

export const REASON_TEXTS: Record<string, string> = {
  NO_METER: "kein aktiver Zählpunkt",
  NO_NAME: "Zählpunkt ohne Namen",
  NO_COMMUNITY: "keine Gemeinschaft mit diesem Namen",
  AMBIGUOUS: "mehrere Gemeinschaften mit dieser RC-Nummer",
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
  return CLASS_TEXTS[r.class] ?? r.class;
}

export const communityText = (c: BulkCommunity | null) => c ? `${c.name} · ${c.tenant} · ${c.rcNumber}` : "";

// "AT48 … 5864 → AT61 … 3201"; a member or community without IBAN shows "—" or "(leer)"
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
