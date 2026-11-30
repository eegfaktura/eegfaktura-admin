import {AuthService} from "./auth.service";
import {bankApplyItems, BankPlan, BulkChangeService} from "./bulkchange.service";
import previewResponse from "./__fixtures__/bulkchange/bankdata.preview.response.json";
import applyRequest from "./__fixtures__/bulkchange/bankdata.apply.request.json";
import applyResponse from "./__fixtures__/bulkchange/bankdata.apply.response.json";

// Contract of "Bankdaten übernehmen" with eegfaktura-backend (copies of api/testdata/bulkchange/bankdata.*, source
// commit in the fixtures' README).

const authService = {getToken: async () => "token"} as unknown as AuthService;

const answer = (status: number, body: unknown) => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("bank data contract", () => {
  const service = new BulkChangeService(authService);

  it("posts the preview with the platform community in the header and no body", async () => {
    const fetchMock = answer(200, previewResponse);
    await expect(service.bankDataPreview("RC000000")).resolves.toEqual(previewResponse);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/bulkchange\/bankdata\/preview$/);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({Authorization: "Bearer token", tenant: "RC000000"});
    expect(init.body).toBeUndefined();
  });

  it("apply sends the rows 'wird übernommen' with the fingerprints of the preview", async () => {
    const items = bankApplyItems(previewResponse as BankPlan);
    // the fixture's apply request has a second row that is the same by now (skipped, CHANGED_SINCE_PREVIEW)
    expect(items).toEqual([applyRequest.items[0]]);

    const fetchMock = answer(200, applyResponse);
    const res = await service.bankDataApply("RC000000", applyRequest.items);
    expect(res.changed).toBe(1);
    expect(res.skipped).toEqual([{participantId: "d4450000-0000-4000-8000-000000000004", reason: "CHANGED_SINCE_PREVIEW"}]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/bulkchange\/bankdata\/apply$/);
    expect(init.headers).toEqual({Authorization: "Bearer token", tenant: "RC000000", "Content-Type": "application/json"});
    expect(JSON.parse(init.body)).toEqual(applyRequest);
  });

  it("the answers carry the IBANs only shortened", () => {
    const text = JSON.stringify([previewResponse, applyResponse]);
    expect(text).not.toMatch(/AT\d{2}\s?\d{4}\s?\d{4}/);
    previewResponse.rows.forEach(r => expect(Object.keys(r)).not.toContain("owner"));
  });

  it("null lists become empty arrays", async () => {
    answer(200, {counts: {changed: 0, unchanged: 0, noAccount: 0, notMatchable: 0}, rows: null});
    expect((await service.bankDataPreview("RC000000")).rows).toEqual([]);
    answer(200, {changed: 0, skipped: null, rows: [{...applyResponse.rows[0], hints: null, fields: null}]});
    const res = await service.bankDataApply("RC000000", applyRequest.items);
    expect(res.skipped).toEqual([]);
    expect(res.rows[0].hints).toEqual([]);
    expect(res.rows[0].fields).toEqual([]);
  });
});
