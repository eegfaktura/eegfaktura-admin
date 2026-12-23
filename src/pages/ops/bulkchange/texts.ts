import {BulkAction, BulkChangeError, BulkClass, BulkCommunity, BulkCondition, BulkDirection, BulkField, BulkRule, BulkTariff} from "../../../services/bulkchange.service";
import {num} from "../format";

// German texts of the bulk change page. backend sends codes (classes, F1–F8, H1–H11, L1–L3, skip reasons,
// error codes 6100–6107); the texts belong to admin (konzept-massenaenderungen.md, Fachliche Logik 7 and 8).

export const FIELD_LABELS: Record<BulkField, string> = {
  DEBIT_TYPE: "Einzugsart",
  MANDATE_REFERENCE: "Mandatsreferenz",
  MANDATE_DATE: "Mandatsdatum",
  PARTICIPANT_TARIFF: "Mitgliedstarif",
  METER_TARIFF: "Zählpunkttarif",
};

export const ACTION_LABELS: Record<BulkAction, string> = {
  SET: "Wert setzen",
  CLEAR: "leer setzen",
  COPY: "aus Mitgliedsnummer kopieren",
  FROM_FILE: "Wert aus Datei",
};

// "leer setzen" reads differently per field: an empty tariff is "kein Tarif".
export const clearLabel = (field: BulkField) =>
  field === "PARTICIPANT_TARIFF" || field === "METER_TARIFF" ? "kein Tarif"
    : field === "MANDATE_REFERENCE" ? "leer setzen (Mitgliedsnummer gilt)"
      : field === "MANDATE_DATE" ? "leer setzen („Mitglied seit“ gilt)"
        : "leer setzen (nicht gewählt)";

export const CONDITION_LABELS: Record<BulkCondition, string> = {
  ALL: "alle",
  EMPTY: "nur wo leer",
  EQUALS: "nur wo gleich …",
};

export const DIRECTION_LABELS: Record<BulkDirection, string> = {
  CONSUMPTION: "Verbrauch",
  GENERATOR: "Erzeugung",
};

export const DEBIT_TYPE_LABELS: Record<string, string> = {
  CORE: "CORE (normale Lastschrift)",
  B2B: "B2B (Firmenlastschrift)",
  NONE: "Kein SEPA",
};

// A tariff in the dropdown; member tariffs (EEG) name their joining fee, which a new tariff makes due (H7).
export const tariffLabel = (t: BulkTariff) => t.type !== "EEG" ? t.name
  : t.joiningFee > 0
    ? `${t.name} (Beitrittsgebühr ${t.joiningFee.toLocaleString("de-AT", {style: "currency", currency: "EUR"})})`
    : `${t.name} (ohne Beitrittsgebühr)`;

// A value of the rule's field in plain text: "Kein SEPA", the tariff name, the date as entered.
const valueText = (field: BulkField, v: string, tariffs: BulkTariff[] | null) =>
  field === "DEBIT_TYPE" ? DEBIT_TYPE_LABELS[v] ?? v
    : field === "PARTICIPANT_TARIFF" || field === "METER_TARIFF" ? tariffs?.find(t => t.id === v)?.name ?? v : v;

// One line naming community and rule above the apply button, e.g.
// "Gemeinschaft: EEG X · Tenant TE1 (RC RC1) — Einzugsart: Wert setzen „CORE (normale Lastschrift)“, nur wo leer"
export function ruleSummary(rule: BulkRule, c: BulkCommunity, tariffs: BulkTariff[] | null): string {
  const field = FIELD_LABELS[rule.field] + (rule.direction ? ` (${DIRECTION_LABELS[rule.direction]})` : "");
  const action = rule.action === "CLEAR" ? clearLabel(rule.field) : ACTION_LABELS[rule.action];
  const value = rule.action === "SET" ? ` „${valueText(rule.field, rule.value ?? "", tariffs)}“`
    : rule.action === "COPY" ? ` „${rule.prefix ?? ""}‹Mitgliedsnummer${rule.padLength ? `, ${rule.padLength} Stellen` : ""}›${rule.suffix ?? ""}“`
      : rule.action === "FROM_FILE" ? ` (${num(rule.values?.length ?? 0)} Zeilen)` : "";
  const condition = rule.condition === "EQUALS"
    ? `nur wo gleich „${valueText(rule.field, rule.conditionValue ?? "", tariffs)}“` : CONDITION_LABELS[rule.condition];
  return `Gemeinschaft: ${c.name} · Tenant ${c.tenant} (RC ${c.rcNumber}) — ${field}: ${action}${value}, ${condition}`;
}

export const CLASS_LABELS: Record<BulkClass, string> = {
  CHANGED: "geändert",
  UNCHANGED_CONDITION: "unverändert: Bedingung nicht erfüllt",
  UNCHANGED_TARGET: "unverändert: hat schon den Zielwert",
  UNCHANGED_NOT_IN_FILE: "unverändert: nicht in der Datei",
  ERROR: "Fehler — wird nicht geändert",
};

// A member number of the file without a member in the community (FROM_FILE).
export const NOT_FOUND_LABEL = "nicht in der Gemeinschaft gefunden";

export interface CodeText {
  short: string;
  long: string;
}

export const ERROR_TEXTS: Record<string, CodeText> = {
  F1: {short: "Referenz ungültig", long: "Die Mandatsreferenz wäre ungültig: höchstens 35 Zeichen, nur Buchstaben, Ziffern, Leerzeichen (nicht am Anfang oder Ende) und + ? / - : ( ) . , ' (keine Umlaute, kein _)."},
  F2: {short: "Referenz vergeben", long: "Referenz bereits vergeben (in dieser oder einer EEG mit derselben Gläubiger-ID)."},
  F3: {short: "Datum ungültig", long: "Das Mandatsdatum ist ungültig (nicht lesbar oder vor 1900) oder liegt in der Zukunft."},
  F4: {short: "Tarif passt nicht", long: "Der Tarif passt nicht: nicht in dieser Gemeinschaft, archiviert, falscher Typ oder falsche Richtung."},
  F5: {short: "Quellfeld leer", long: "Die Mitgliedsnummer ist leer; der Wert bleibt, wie er ist."},
  F6: {short: "keine Bankverbindung", long: "Das Mitglied hat keine Bankverbindung; es wird keine angelegt."},
  F7: {short: "Nummer mehrfach vergeben", long: "Die Mitgliedsnummer aus der Datei gehört in dieser Gemeinschaft mehreren Mitgliedern; keines davon wird geändert."},
  F8: {short: "widersprüchliche Werte", long: "Die Mitgliedsnummer steht mehrfach in der Datei, mit verschiedenen Werten; das Mitglied wird nicht geändert."},
};

export const HINT_TEXTS: Record<string, CodeText> = {
  H1: {short: "keine IBAN", long: "Keine IBAN: Das Mitglied fehlt in der Lastschrift-Datei für die Bank. eegFaktura lässt Mitglieder ohne IBAN dort weg und listet sie beim Export auf."},
  H2: {short: "ohne Mandatsreferenz", long: "Ohne wirksame Mandatsreferenz: Die Lastschrift geht ohne Mandatskennung hinaus."},
  H3: {short: "ohne Mandatsdatum", long: "Ohne wirksames Mandatsdatum: Weder Mandatsdatum noch „Mitglied seit“ ist gesetzt; das Unterschriftsdatum bleibt leer."},
  H4: {short: "Referenz ungültig/doppelt", long: "Die neue Einzugsart macht eine ungültige oder doppelte Mandatsreferenz wirksam (auch in einer EEG mit derselben Gläubiger-ID)."},
  H5: {short: "B2B bei Privatperson", long: "B2B (Firmenlastschrift) gibt es nur für Unternehmen; das Mitglied ist als Privatperson geführt."},
  H6: {short: "Mandatsänderung", long: "Die wirksame Mandatsreferenz ändert sich bei einem Mitglied, das schon per Lastschrift zahlt; die Bank erfährt von der Mandatsänderung nichts."},
  H7: {short: "Beitrittsgebühr", long: "Der neue Tarif hat eine Beitrittsgebühr: fällig bei der ersten Energieabrechnung des Mitglieds, sonst über „Gebühr anfordern“."},
  H8: {short: "dritter USt-Satz", long: "Der USt-Satz der Beitrittsgebühr ist weder 0 % noch in der Gemeinschaft schon verwendet: Ein dritter USt-Satz auf einer Rechnung bricht die Abrechnung ab."},
  H9: {short: "kein Tarif", long: "Kein Tarif: Preis und Beitrittsgebühr fehlen in der Abrechnung."},
  H10: {short: "Leerzeichen", long: "Die Mandatsreferenz enthält Leerzeichen. SEPA erlaubt sie, aber nicht jede Bank nimmt sie an – mit der Bank der Gemeinschaft klären."},
  H11: {short: "nicht aufgefüllt", long: "Die Mitgliedsnummer enthält nicht nur Ziffern und wurde nicht mit Nullen aufgefüllt, sondern so übernommen, wie sie gespeichert ist."},
};

export const RUN_HINT_TEXTS: Record<string, string> = {
  L1: "Der Gemeinschaft fehlt IBAN oder BIC: Der Lastschrift-Export bricht ganz ab, auch die Überweisungen.",
  L2: "Die Gemeinschaft hat keine Gläubiger-ID: Es entsteht keine Lastschrift-Datei.",
  L3: "Die Änderung gilt für die nächste Abrechnung (P2P/Eigenversorgung: den nächsten Vorschau-Lauf); ein schon gerechneter Vorschau-Lauf muss wiederholt werden. Erstellte Rechnungen und Lastschrift-Dateien bleiben, wie sie sind.",
};

export const SKIP_TEXTS: Record<string, string> = {
  CHANGED_SINCE_PREVIEW: "Seit der Vorschau geändert — nicht geschrieben.",
  ...Object.fromEntries(Object.entries(ERROR_TEXTS).map(([k, v]) => [k, v.long])),
};

// Text of a code; an unknown code (newer backend) is shown as it is rather than hidden.
export const codeText = (table: Record<string, CodeText>, code: string): CodeText =>
  table[code] ?? {short: code, long: `Unbekannter Code ${code}`};

export type BulkOperation = "communities" | "tariffs" | "preview" | "apply";

export interface ErrorView {
  text: string;
  // the preview no longer matches the data: offer to compute it again
  reloadPreview: boolean;
}

// The words of a page for the errors whose text differs between the bulk change and "Bankdaten übernehmen".
export interface ErrorTexts {
  // apply failed (6105), nothing changed
  failed: string;
  // apply without a clear outcome, followed by the status
  unclear: string;
  // 403/6106 and 403 without the role
  noUserName: string;
  noRole: string;
  // 409, 413, 400/6102, 400/6101
  busy: string;
  tooMany: string;
  stale: string;
  duplicate: string;
  // another 400, followed by the server's text (if shown) and "."
  invalid: string;
  // whether the server's text is shown (only the rule error 6100 and the failure 6105 carry one)
  serverText: boolean;
}

export const BULK_ERROR_TEXTS: ErrorTexts = {
  failed: "Die Massenänderung ist fehlgeschlagen; es wurde nichts geändert (500). Bitte später erneut versuchen.",
  unclear: "Das Ergebnis des Anwendens ist unklar",
  noUserName: "Im Anmelde-Token fehlt der Benutzername; die Massenänderung wird nicht ausgeführt (403).",
  noRole: "Keine Berechtigung (403). Die Massenänderung setzt die Realm-Rolle „superuser“ voraus; nach einer neuen "
    + "Zuweisung einmal ab- und anmelden.",
  busy: "Für diese Gemeinschaft oder Gläubiger-ID läuft gerade eine Massenänderung, oder ein Tarif wird archiviert "
    + "(409). Nichts geändert; bitte gleich noch einmal versuchen.",
  tooMany: "Zu viele Treffer für einen Lauf (413). Nichts geändert; bitte die Regel mit einer Bedingung enger fassen "
    + "und in mehreren Läufen ändern.",
  stale: "Vorschau veraltet: Ein Treffer gehört nicht (mehr) zur Gemeinschaft (400). Nichts geändert; bitte die "
    + "Vorschau neu berechnen.",
  duplicate: "Ein Treffer ist doppelt in der Anfrage (400). Nichts geändert; bitte die Vorschau neu berechnen.",
  invalid: "Die Regel ist ungültig (400)",
  serverText: true,
};

// A failed call as the support reads it, in the words of the page (default: the bulk change). The server's text
// says which part of the rule is wrong or whether the outcome of apply is unclear.
export function describeError(e: unknown, op: BulkOperation, texts: ErrorTexts = BULK_ERROR_TEXTS): ErrorView {
  const err = e instanceof BulkChangeError ? e : new BulkChangeError(0, 0, "");
  const server = texts.serverText && err.serverText ? ` (${err.serverText})` : "";
  const view = (text: string, reloadPreview = false) => ({text, reloadPreview});
  if (err.status === 0 || err.status >= 500) {
    // 6105: the transaction failed, nothing changed - the preview stays for another try. 6108 (the COMMIT
    // failed), no answer at all or a gateway error: whether it was written is unknown - compute the preview again.
    if (op === "apply" && err.code === 6105) {
      return view(texts.failed);
    }
    if (op === "apply") {
      return view(texts.unclear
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
      return view(err.code === 6106 ? texts.noUserName : texts.noRole);
    case 404:
      return view("Die Gemeinschaft ist unbekannt (404). Bitte die Liste neu laden.");
    case 409:
      return view(texts.busy);
    case 413:
      return view(texts.tooMany);
    case 400:
      if (err.code === 6102) return view(texts.stale, true);
      if (err.code === 6101) return view(texts.duplicate, true);
      return view(`${texts.invalid}${server}.`);
  }
  return view(`Anfrage fehlgeschlagen (${err.status})${server}.`);
}
