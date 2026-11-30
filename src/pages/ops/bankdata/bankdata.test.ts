import {BankPlan, BankRow, BulkChangeError} from "../../../services/bulkchange.service";
import previewResponse from "../../../services/__fixtures__/bulkchange/bankdata.preview.response.json";
import {describeBankError, followUpCsv, followUpFileName, ibanText, members, platformOf, resultText} from "./bankdata";

const rows = (previewResponse as BankPlan).rows;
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

  it("finds the platform community by tenant first, RC number second", () => {
    const byRc = {tenant: "VFEEG", name: "VFEEG", rcNumber: "rc000000 "};
    const byTenant = {tenant: "RC000000", name: "Verein", rcNumber: "x"};
    const other = {tenant: "TE000441", name: "EEG", rcNumber: "RC100441"};
    expect(platformOf([other, byRc])).toBe(byRc);
    expect(platformOf([byRc, byTenant, other])).toBe(byTenant);
    expect(platformOf([other])).toBeUndefined();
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
});

describe("bank data CSV", () => {
  it("lists only 'kein Konto' and 'nicht zuordenbar', without IBANs", () => {
    const csv = followUpCsv(rows);
    expect(csv.startsWith("﻿Mitgliedsnummer;Mitglied;Zählpunkt-Name;Gemeinschaft;Grund\r\n")).toBe(true);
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
