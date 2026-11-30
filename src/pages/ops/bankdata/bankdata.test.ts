import {BankPlan, BankRow} from "../../../services/bulkchange.service";
import previewResponse from "../../../services/__fixtures__/bulkchange/bankdata.preview.response.json";
import {followUpCsv, followUpFileName, ibanText, isPlatform, resultText} from "./bankdata";

const rows = (previewResponse as BankPlan).rows;
const row = (nr: string) => rows.find(r => r.participantNumber === nr) as BankRow;

describe("bank data texts", () => {
  it("names what changes, or why nothing does", () => {
    expect(resultText(row("01"))).toBe("wird übernommen (Kontonummer, Kontoinhaber, Bank)");
    expect(resultText(row("02"))).toBe("bleibt – Gemeinschaft hat kein Konto");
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

  it("finds the platform community by RC number or tenant", () => {
    expect(isPlatform({tenant: "VFEEG", name: "VFEEG", rcNumber: "rc000000 "})).toBe(true);
    expect(isPlatform({tenant: "RC000000", name: "VFEEG", rcNumber: "x"})).toBe(true);
    expect(isPlatform({tenant: "TE000441", name: "EEG", rcNumber: "RC100441"})).toBe(false);
  });
});

describe("bank data CSV", () => {
  it("lists only 'kein Konto' and 'nicht zuordenbar', without IBANs", () => {
    const csv = followUpCsv(rows);
    expect(csv.startsWith("﻿Mitgliedsnummer;Mitglied;Zählpunkt-Name;Gemeinschaft;Grund\r\n")).toBe(true);
    const lines = csv.trim().split("\r\n").slice(1);
    expect(lines).toEqual([
      "02;EEG Sieben;TE000447;EEG Sieben · TE000447 · RC100447;bleibt – Gemeinschaft hat kein Konto",
      "03;Harald Beispiel;Harald Beispiel;;nicht zuordenbar: keine Gemeinschaft mit diesem Namen",
    ]);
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
