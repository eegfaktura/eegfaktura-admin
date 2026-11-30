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

// The flow of the page against the fixtures: platform community preselected, preview, CSV, confirmation, apply,
// errors.

const platform = {tenant: "RC000000", name: "VFEEG", rcNumber: "RC000000"};
const other = {tenant: "TE000441", name: "EEG Massenänderung", rcNumber: "RC100441"};

const makeService = () => ({
  communities: vi.fn().mockResolvedValue([other, platform]),
  bankDataPreview: vi.fn().mockResolvedValue(previewResponse as BankPlan),
  bankDataApply: vi.fn().mockResolvedValue(applyResponse),
});

const previewButton = () => screen.getByRole("button", {name: "Vorschau"});
const applyButton = () => screen.getByRole("button", {name: /übernehmen$/});
const checkbox = () => screen.getByRole("checkbox", {name: /^Vorschau für .* geprüft$/});
const table = () => screen.getByRole("table", {name: "Vorschau"});

const toPreview = async (service: ReturnType<typeof makeService>) => {
  render(<BankDataPage service={service as unknown as BulkChangeService}/>);
  await waitFor(() => expect(previewButton()).toBeEnabled());
  fireEvent.click(previewButton());
  await screen.findByRole("table", {name: "Vorschau"});
};

const confirmAndApply = () => {
  fireEvent.click(checkbox());
  fireEvent.click(applyButton());
};

describe("BankDataPage", {timeout: 15000}, () => {
  beforeEach(() => {
    downloads.length = 0;
  });

  it("preselects the platform community RC000000", async () => {
    render(<BankDataPage service={makeService() as unknown as BulkChangeService}/>);
    await waitFor(() => expect(screen.getByLabelText(/Gemeinschaft \(Name/)).toHaveValue("VFEEG · Tenant RC000000 · RC000000"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("previews the chosen community and shows counts and rows; 'schon gleich' folded", async () => {
    const service = makeService();
    await toPreview(service);
    expect(service.bankDataPreview).toHaveBeenCalledWith("RC000000");
    expect(screen.getByRole("heading", {name: "Vorschau: 4 Mitglieder"})).toBeInTheDocument();
    expect(table()).toHaveTextContent("AT61 … 3201 → AT48 … 5864");
    expect(table()).toHaveTextContent("Harald Beispiel");
    expect(table()).not.toHaveTextContent("EEG Acht");
    fireEvent.click(screen.getByRole("button", {name: /schon gleich.*anzeigen/}));
    expect(table()).toHaveTextContent("EEG Acht");
  });

  it("folds 'schon gleich' again on a new preview", async () => {
    await toPreview(makeService());
    fireEvent.click(screen.getByRole("button", {name: /schon gleich.*anzeigen/}));
    fireEvent.click(previewButton());
    await waitFor(() => expect(table()).not.toHaveTextContent("EEG Acht"));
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

  it("applies only after 'Vorschau geprüft' and reports what was skipped", async () => {
    const service = makeService();
    await toPreview(service);
    expect(applyButton()).toBeDisabled();
    confirmAndApply();
    await waitFor(() => expect(service.bankDataApply).toHaveBeenCalledWith("RC000000", [applyRequest.items[0]]));
    expect(await screen.findByText(/seit der Vorschau geändert/)).toBeInTheDocument();
    expect(screen.queryByRole("table", {name: "Vorschau"})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "Neue Vorschau"}));
    await screen.findByRole("table", {name: "Vorschau"});
    expect(service.bankDataPreview).toHaveBeenCalledTimes(2);
    expect(checkbox()).not.toBeChecked();
  });

  it("another community: warning, preview yes, apply no", async () => {
    const service = makeService();
    render(<BankDataPage service={service as unknown as BulkChangeService}/>);
    await waitFor(() => expect(previewButton()).toBeEnabled());
    const input = screen.getByLabelText(/Gemeinschaft \(Name/);
    fireEvent.change(input, {target: {value: "Massen"}});
    fireEvent.click(await screen.findByRole("option", {name: /TE000441/}));
    expect(screen.getByText(/nicht die Plattform-Gemeinschaft/)).toBeInTheDocument();
    fireEvent.click(previewButton());
    await screen.findByRole("table", {name: "Vorschau"});
    expect(service.bankDataPreview).toHaveBeenCalledWith("TE000441");
    expect(checkbox()).toBeDisabled();
    expect(applyButton()).toBeDisabled();
  });

  it("nothing to take over: the button is disabled", async () => {
    const service = makeService();
    service.bankDataPreview.mockResolvedValue({...previewResponse, counts: {...previewResponse.counts, changed: 0},
      rows: previewResponse.rows.filter(r => r.class !== "CHANGED")} as BankPlan);
    await toPreview(service);
    fireEvent.click(checkbox());
    expect(applyButton()).toBeDisabled();
  });

  it("a stale preview on apply (400, 6102) drops it and offers a new one", async () => {
    const service = makeService();
    service.bankDataApply.mockRejectedValue(new BulkChangeError(400, 6102, ""));
    await toPreview(service);
    confirmAndApply();
    expect(await screen.findByRole("button", {name: "Vorschau neu berechnen"})).toBeEnabled();
    expect(screen.queryByRole("table", {name: "Vorschau"})).not.toBeInTheDocument();
  });

  it("an apply error that keeps the preview is shown next to the apply button", async () => {
    const service = makeService();
    service.bankDataApply.mockRejectedValue(new BulkChangeError(409, 6104, ""));
    await toPreview(service);
    confirmAndApply();
    const alert = await screen.findByText(/409/);
    const section = table().closest("section") as HTMLElement;
    expect(section).toContainElement(alert);
  });

  it("403 on the preview names the role", async () => {
    const service = makeService();
    service.bankDataPreview.mockRejectedValue(new BulkChangeError(403, 0, ""));
    render(<BankDataPage service={service as unknown as BulkChangeService}/>);
    await waitFor(() => expect(previewButton()).toBeEnabled());
    fireEvent.click(previewButton());
    expect(await screen.findByText(/superuser/)).toBeInTheDocument();
  });
});
