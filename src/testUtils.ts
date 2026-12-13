// Helpers of the tests (not part of the app; tsconfig.json leaves this file out like the tests).
import {onTestFinished, vi} from "vitest";
import {Api, EegService} from "./services/eeg.service";
import {PortalService} from "./services/portal.service";

// fetch answers every call with the status and the JSON body (vitest restores fetch after the test)
export const answer = (status: number, body: unknown, statusText = "") => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: async () => body,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

// a promise the test resolves when it wants
export const deferred = <T = void>() => {
  let resolve: (v: T) => void = () => {};
  const promise = new Promise<T>(r => { resolve = r });
  return {promise, resolve};
};

// a file with the content; jsdom's File has no arrayBuffer()
export const fileWith = (content: ArrayBuffer, name: string) => {
  const file = new File([content], name);
  file.arrayBuffer = async () => content;
  return file;
};

// the EegService of the app (a module singleton) for the current test; the one before is back after it
export const stubEegService = (service: Partial<EegService>) => {
  const before = Api.eegService;
  Api.eegService = service as EegService;
  onTestFinished(() => { Api.eegService = before; });
};

// the same for the PortalService (undefined until the app sets it up)
export const stubPortalService = (service: Partial<PortalService>) => {
  const before = Api.portalService;
  Api.portalService = service as PortalService;
  onTestFinished(() => { Api.portalService = before; });
};
