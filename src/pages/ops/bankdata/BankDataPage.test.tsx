import React from "react";
import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import BankDataPage from "./BankDataPage";
import {BankPlan, BulkChangeError, BulkChangeService} from "../../../services/bulkchange.service";
import previewResponse from "../../../services/__fixtures__/bulkchange/bankdata.preview.response.json";
import applyResponse from "../../../services/__fixtures__/bulkchange/bankdata.apply.response.json";
import applyRequest from "../../../services/__fixtures__/bulkchange/bankdata.apply.request.json";

const downloads = vi.hoisted(() => [] as { name: string, content: string }[]);
vi.mock("../bulkchange/csv", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../bulkchange/csv")>()),
  downloadCsv: (name: string, content: string) => downloads.push({name, content}),
}));

// The flow of the page against the fixtures: platform community preselected, preview, CSV, apply, errors.

const platform = {tenant: "RC000000", name: "VFEEG", rcNumber: "RC000000"};
const other = {tenant: "TE000441", name: "EEG Massenänderung", rcNumber: "RC100441"};

const makeService = () => ({
  communities: vi.fn().mockResolvedValue([other, platform]),
  bankDataPreview: vi.fn().mockResolvedValue(previewResponse as BankPlan),
  bankDataApply: vi.fn().mockResolvedValue(applyResponse),
});

const toPreview = async (service: ReturnType<typeof makeService>, members = 4) => {
  render(<BankDataPage service={service as unknown as BulkChangeService}/>);
  await waitFor(() => expect(screen.getByRole("button", {name: "Vorschau"})).toBeEnabled());
  fireEvent.click(screen.getByRole("button", {name: "Vorschau"}));
  await screen.findByText(`Vorschau: ${members} Mitglieder`);
};

describe("BankDataPage", {timeout: 15000}, () => {
  beforeEach(() => {
    downloads.length = 0;
  });

  it("preselects the platform community RC000000", async () => {
    render(<BankDataPage service={makeService() as unknown as BulkChangeService}/>);
    await waitFor(() => expect(screen.getByLabelText(/Gemeinschaft \(Name/)).toHaveValue("VFEEG · Tenant RC000000 · RC000000"));
  });

  it("previews the chosen community and shows counts and rows; 'schon gleich' folded", async () => {
    const service = makeService();
    await toPreview(service);
    expect(service.bankDataPreview).toHaveBeenCalledWith("RC000000");
    expect(screen.getByText("● 1 werden geändert")).toBeInTheDocument();
    expect(screen.getByText("● 1 schon gleich")).toBeInTheDocument();
    expect(screen.getByText("● 1 Gemeinschaft ohne Konto")).toBeInTheDocument();
    expect(screen.getByText("● 1 nicht zuordenbar")).toBeInTheDocument();
    expect(screen.getByText("AT61 … 3201 → AT48 … 5864")).toBeInTheDocument();
    expect(screen.getByText("nicht zuordenbar: keine Gemeinschaft mit diesem Namen")).toBeInTheDocument();
    expect(screen.queryByText("EEG Acht (04)")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "… 1 Mitglieder „schon gleich“ anzeigen"}));
    expect(screen.getByText("EEG Acht (04)")).toBeInTheDocument();
  });

  it("warns on a direct debit row whose IBAN changes", async () => {
    await toPreview(makeService());
    expect(screen.getAllByText(/Mitglied zahlt per Lastschrift/)).toHaveLength(1);
  });

  it("downloads the list to ask about without IBANs", async () => {
    await toPreview(makeService());
    fireEvent.click(screen.getByRole("button", {name: "Liste (CSV)"}));
    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toMatch(/^bankdaten-RC000000-nachfragen-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(downloads[0].content).toContain("EEG Sieben");
    expect(downloads[0].content).not.toMatch(/AT\d\d|…/);
  });

  it("'N übernehmen' sends the changed rows and reports what was skipped", async () => {
    const service = makeService();
    await toPreview(service);
    fireEvent.click(screen.getByRole("button", {name: "1 übernehmen"}));
    expect(await screen.findByText("1 Mitglieder geändert")).toBeInTheDocument();
    expect(service.bankDataApply).toHaveBeenCalledWith("RC000000", [applyRequest.items[0]]);
    expect(screen.getByText(/1 seit der Vorschau geändert – neue Vorschau/)).toBeInTheDocument();
    expect(screen.queryByText("Vorschau: 4 Mitglieder")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "Neue Vorschau"}));
    await screen.findByText("Vorschau: 4 Mitglieder");
    expect(service.bankDataPreview).toHaveBeenCalledTimes(2);
  });

  it("nothing to take over: the button is disabled", async () => {
    const service = makeService();
    service.bankDataPreview.mockResolvedValue({...previewResponse, counts: {...previewResponse.counts, changed: 0},
      rows: previewResponse.rows.filter(r => r.class !== "CHANGED")} as BankPlan);
    await toPreview(service, 3);
    expect(screen.getByRole("button", {name: "0 übernehmen"})).toBeDisabled();
  });

  it("a stale preview on apply (400, 6102) drops it and offers a new one", async () => {
    const service = makeService();
    service.bankDataApply.mockRejectedValue(new BulkChangeError(400, 6102, ""));
    await toPreview(service);
    fireEvent.click(screen.getByRole("button", {name: "1 übernehmen"}));
    expect(await screen.findByText(/Vorschau veraltet/)).toBeInTheDocument();
    expect(screen.queryByText("Vorschau: 4 Mitglieder")).not.toBeInTheDocument();
    expect(screen.getByRole("button", {name: "Vorschau neu berechnen"})).toBeEnabled();
  });

  it("403 on the preview names the role", async () => {
    const service = makeService();
    service.bankDataPreview.mockRejectedValue(new BulkChangeError(403, 0, ""));
    render(<BankDataPage service={service as unknown as BulkChangeService}/>);
    await waitFor(() => expect(screen.getByRole("button", {name: "Vorschau"})).toBeEnabled());
    fireEvent.click(screen.getByRole("button", {name: "Vorschau"}));
    expect(await screen.findByText(/superuser/)).toBeInTheDocument();
  });
});
