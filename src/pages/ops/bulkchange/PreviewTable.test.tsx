import React from "react";
import {fireEvent, render, screen, within} from "@testing-library/react";
import {ThemeProvider} from "@mui/material";
import {theme} from "../../../theme";
import PreviewTable, {countsLine, presentCodes, RowsTable} from "./PreviewTable";
import {BulkPreview, normPreview} from "../../../services/bulkchange.service";
import previewResponse from "../../../services/__fixtures__/bulkchange/preview.response.json";
import previewFileResponse from "../../../services/__fixtures__/bulkchange/preview.file.response.json";

// as the service hands them on
const preview = normPreview(previewResponse as BulkPreview);
const filePreview = normPreview(previewFileResponse as BulkPreview);

describe("PreviewTable", () => {
  it("the legend lists only the codes of this preview", () => {
    render(<PreviewTable field="MANDATE_REFERENCE" preview={preview} onDownload={() => undefined}/>);
    fireEvent.click(screen.getByText("Bedeutung der Hinweise und Fehler"));
    const legend = screen.getByText("Bedeutung der Hinweise und Fehler").closest(".MuiAccordion-root") as HTMLElement;
    const codes = within(legend).getAllByText(/^[FH]\d$/).map(e => e.textContent);
    expect(codes).toEqual(["F5", "H6"]);
  });

  it("no legend without codes", () => {
    const quiet = {...preview, rows: preview.rows.filter(r => !r.error && r.hints.length === 0)};
    render(<PreviewTable field="MANDATE_REFERENCE" preview={quiet} onDownload={() => undefined}/>);
    expect(screen.queryByText("Bedeutung der Hinweise und Fehler")).toBeNull();
  });

  it("presentCodes: errors before hints, by number", () => {
    const rows = [{...preview.rows[0], hints: ["H9", "H1"], error: undefined}, {...preview.rows[3], hints: ["H10"]}];
    expect(presentCodes(rows)).toEqual(["F5", "H1", "H9", "H10"]);
  });

  it("counts line: singular and plural, grouped numbers", () => {
    expect(countsLine({changed: 1234, withHint: 1, unchangedCondition: 0, unchangedTarget: 1, errors: 1, unchangedNotInFile: 0}))
      .toMatch(/^1.234 geändert .* 1 hat schon den Zielwert\) · 1 Fehler \(wird nicht geändert\)$/);
    expect(countsLine({changed: 0, withHint: 0, unchangedCondition: 2, unchangedTarget: 2, errors: 2, unchangedNotInFile: 0}))
      .toMatch(/2 haben schon den Zielwert\) · 2 Fehler \(werden nicht geändert\)$/);
  });

  it("value from file: members not in the file count as unchanged, numbers not found are listed", () => {
    expect(countsLine(filePreview.counts)).toMatch(/2 unverändert \(0 Bedingung nicht erfüllt, 1 hat schon den Zielwert, 1 nicht in der Datei\)/);
    render(<PreviewTable field="MANDATE_REFERENCE" preview={filePreview} onDownload={() => undefined}/>);
    expect(screen.getByText(/Nicht in der Gemeinschaft gefunden: 1 Nummer aus der Datei/)).toBeInTheDocument();
    expect(screen.getByText(/0009/)).toBeInTheDocument();
    expect(screen.getByRole("button", {name: "unverändert (2)"})).toBeInTheDocument();
  });
});

describe("RowsTable", () => {
  it("speaks German (texts of the app theme) and offers no column filter", () => {
    render(<ThemeProvider theme={theme}><RowsTable field="MANDATE_REFERENCE" rows={[]}/></ThemeProvider>);
    expect(screen.getByText("Keine Einträge")).toBeInTheDocument();
    expect(screen.getByText("Zeilen pro Seite:")).toBeInTheDocument();
    // the header buttons only show on hover
    fireEvent.click(document.querySelector('button[aria-label="Menü"]') as HTMLElement);
    const items = screen.getAllByRole("menuitem").map(i => i.textContent);
    expect(items.length).toBeGreaterThan(0);
    expect(items.some(t => /filter/i.test(t ?? ""))).toBe(false);
  });
});
