import {BankPlan, BankRow, BulkChangeError} from "../../../services/bulkchange.service";
import {BulkOperation, describeError} from "../bulkchange/texts";
import previewResponse from "../../../services/__fixtures__/bulkchange/bankdata.preview.response.json";
import {BANK_ERROR_TEXTS, followUpCsv, followUpFileName, ibanText, members, resultText} from "./bankdata";

const rows = (previewResponse as BankPlan).rows;
const describeBankError = (e: unknown, op: BulkOperation) => describeError(e, op, BANK_ERROR_TEXTS);
const row = (nr: string) => rows.find(r => r.participantNumber === nr) as BankRow;

describe("bank data texts", () => {
  it("names what changes, or why nothing does", () => {
    expect(resultText(row("01"))).toBe("wird übernommen (Kontonummer, Kontoinhaber, Bank)");
    expect(resultText(row("02"))).toBe("bleibt – Gemeinschaft hat kein Konto");
    expect(resultText({...row("02"), reason: "INVALID_IBAN"})).toBe("bleibt – Gemeinschaft hat kein gültiges Konto");
    expect(resultText(row("03"))).toBe("nicht zuordenbar: keine Gemeinschaft mit diesem Namen");
    expect(resultText(row("04"))).toBe("schon gleich");
    expect(resultText({...row("03"), reason: "DUPLICATE"})).toBe("nicht zuordenbar: mehrere Mitglieder für dieselbe Gemeinschaft");
  });

  it("shows the shortened IBANs bisher → neu", () => {
    expect(ibanText(row("01"))).toBe("AT61 … 3201 → AT48 … 5864");
    expect(ibanText(row("02"))).toBe("AT61 … 3201 → (leer)");
    expect(ibanText({...row("01"), oldText: ""})).toBe("— → AT48 … 5864");
    expect(ibanText({...row("03"), oldText: ""})).toBe("—");
  });

  it("counts members in singular and plural", () => {
    expect(members(1)).toBe("1 Mitglied");
    expect(members(0)).toBe("0 Mitglieder");
    expect(members(2)).toBe("2 Mitglieder");
  });

  it("error texts name neither the bulk change nor rules, tariffs or creditor ids", () => {
    const errors = [new BulkChangeError(500, 6105, ""), new BulkChangeError(500, 6108, ""), new BulkChangeError(0, 0, ""),
      new BulkChangeError(403, 0, ""), new BulkChangeError(403, 6106, ""), new BulkChangeError(404, 6103, ""),
      new BulkChangeError(409, 6104, "Massenänderung läuft"), new BulkChangeError(413, 6107, ""),
      new BulkChangeError(400, 6100, "Regel ungültig"), new BulkChangeError(400, 6102, "")];
    for (const e of errors) {
      for (const op of ["communities", "preview", "apply"] as const) {
        expect(describeBankError(e, op).text).not.toMatch(/Massenänderung|Regel|Tarif|Gläubiger/);
      }
    }
    expect(describeBankError(new BulkChangeError(400, 6102, ""), "apply").reloadPreview).toBe(true);
    expect(describeBankError(new BulkChangeError(500, 6108, ""), "apply").reloadPreview).toBe(true);
    expect(describeBankError(new BulkChangeError(500, 6105, ""), "apply").reloadPreview).toBe(false);
  });

  it.each([
    [500, 6105, "apply", "", "Die Bankdaten wurden nicht übernommen; es wurde nichts geändert (500). Bitte später erneut versuchen."],
    [500, 6108, "apply", "", "Ob die Bankdaten übernommen wurden, ist unklar (500). Bitte die Vorschau neu berechnen und prüfen, was schon geändert ist."],
    [0, 0, "apply", "", "Ob die Bankdaten übernommen wurden, ist unklar (keine Antwort vom Server). Bitte die Vorschau neu berechnen und prüfen, was schon geändert ist."],
    [502, 0, "preview", "", "Der Server konnte die Anfrage nicht verarbeiten (502); bitte später erneut versuchen."],
    [401, 0, "preview", "", "Nicht angemeldet oder Sitzung abgelaufen (401). Bitte neu anmelden."],
    [403, 6106, "apply", "", "Im Anmelde-Token fehlt der Benutzername; die Bankdaten werden nicht übernommen (403)."],
    [403, 0, "preview", "", "Keine Berechtigung (403). Die Seite setzt die Realm-Rolle „superuser“ voraus; nach einer neuen Zuweisung einmal ab- und anmelden."],
    [404, 6103, "preview", "", "Die Gemeinschaft ist unbekannt (404). Bitte die Liste neu laden."],
    [409, 6104, "apply", "x", "Für diese Gemeinschaft läuft gerade eine andere Änderung (409). Nichts geändert; bitte gleich noch einmal versuchen."],
    [413, 6107, "preview", "", "Zu viele Zeilen für einen Lauf (413). Nichts geändert."],
    [400, 6102, "apply", "", "Vorschau veraltet (400). Nichts geändert; bitte die Vorschau neu berechnen."],
    [400, 6101, "apply", "", "Vorschau veraltet (400). Nichts geändert; bitte die Vorschau neu berechnen."],
    [400, 6100, "preview", "x", "Die Anfrage ist ungültig (400). Nichts geändert."],
    [422, 0, "preview", "x", "Anfrage fehlgeschlagen (422)."],
  ] as const)("%i/%i on %s: the text word for word, without the server text", (status, code, op, server, text) => {
    expect(describeBankError(new BulkChangeError(status, code, server), op).text).toBe(text);
  });
});

describe("bank data CSV", () => {
  it("lists only 'kein Konto' and 'nicht zuordenbar', without IBANs", () => {
    const csv = followUpCsv(rows);
    expect(csv.startsWith("\uFEFFMitgliedsnummer;Mitglied;Zählpunkt-Name;Gemeinschaft;Grund\r\n")).toBe(true);
    const lines = csv.trim().split("\r\n").slice(1);
    expect(lines.map(l => l.split(";")[0])).toEqual(["02", "03"]);
    expect(csv).not.toMatch(/AT\d\d|…/);
  });

  it("defuses a name that starts like a formula", () => {
    const csv = followUpCsv([{...row("03"), name: "=cmd|' /C calc'!A0"}]);
    expect(csv).toContain(";'=cmd|' /C calc'!A0;");
  });

  it("names the file after the community and the day", () => {
    expect(followUpFileName("RC000000", "2026-11-30")).toBe("bankdaten-RC000000-nachfragen-2026-11-30.csv");
  });
});
