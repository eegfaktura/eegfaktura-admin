import {AuthService} from "./auth.service";
import {EegParticipant, Metering} from "../model/eeg.model";
import {AdminUpdateData} from "../model/admin.model";
import {APIError} from "./api-error";

const ADMIN_API_SERVER = import.meta.env.REACT_APP_ADMIN_SERVER_URL;
const ENERGY_SERVER = import.meta.env.REACT_APP_ENERGY_SERVER_URL;

export class PortalService {

  public constructor(private authService: AuthService) {
  }

  private async getUser() {
    return this.authService.getToken()
  }

  // The error text stays "<status> <statusText>" (the edit dialogs show it); the backend's own
  // message, when admin-backend forwards one as {"message": ...}, travels along as `detail`.
  private async handleErrors(response: Response) {
    if (!response.ok) {
      let detail: string | undefined
      try {
        const message = (await response.json())?.message
        if (typeof message === "string" && message.trim()) detail = message.trim().slice(0, 200)
      } catch {
        // no body or not JSON (older admin-backend): the status alone has to do
      }
      throw new APIError(response.status, response.status, `${response.status} ${response.statusText}`.trim(), detail);
    }
    return response;
  }

  private async update(path: string, proto: string, props: AdminUpdateData) {
    const token = await this.getUser()
    return await fetch(`${ADMIN_API_SERVER}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({...props, updateClass: proto})
    }).then(this.handleErrors).then(res => res.json());
  }

  async changeProcessState(proto: string, props: AdminUpdateData): Promise<Metering> {
    return this.update("/admin/master/update", proto, props)
  }

  async changeParticipantState(proto: string, props: AdminUpdateData): Promise<EegParticipant> {
    return this.update("/admin/master/update/participant", proto, props)
  }

  // Ops: delete raw energy data of one metering point in a time range (dryRun previews
  // the affected amount without writing). Calls energystore directly (same-origin via the
  // admin host's /energystore route) — no backend-to-backend hop. energystore's
  // superuser-aware middleware authorizes the cross-tenant call; the tenant travels as a
  // header, the ecId as a path segment.
  async deleteRawData(props: { tenant: string, ecId: string, meteringPoint: string, start: number, end: number, dryRun: boolean }): Promise<RawDataDeleteResult> {
    const token = await this.getUser()
    const res = await fetch(`${ENERGY_SERVER}/eeg/v2/${encodeURIComponent(props.ecId)}/rawdata/delete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'tenant': props.tenant,
      },
      body: JSON.stringify({
        meteringPoint: props.meteringPoint,
        start: props.start,
        end: props.end,
        dryRun: props.dryRun,
      })
    });
    if (!res.ok) {
      throw new Error(await describeRawDataDeleteError(res));
    }
    return await res.json();
  }
}

// Turns a failed response into something the operator can act on. The previous
// message was just "Anfrage fehlgeschlagen (403)", which cost a round of support
// questions: a 403 here almost always means the account lacks the superuser realm
// role, and nothing in the UI said so.
//
// Two shapes come back from energystore: the delete handler answers with
// {"error": "..."} (rest/common.go respondWithError), while the auth middleware
// writes a bare status with no body at all. So the server detail is appended when
// there is one, but the explanation must stand on its own without it.
async function describeRawDataDeleteError(res: Response): Promise<string> {
  let detail = "";
  try {
    const raw = await res.text();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        detail = typeof parsed?.error === "string" ? parsed.error : raw;
      } catch {
        detail = raw;
      }
      detail = detail.trim().slice(0, 200);
    }
  } catch {
    // Body unreadable — the status alone still carries the explanation below.
  }

  let message: string;
  switch (res.status) {
    case 401:
      message = "Nicht angemeldet oder Sitzung abgelaufen (401). Bitte neu anmelden und erneut versuchen.";
      break;
    case 403:
      message = "Keine Berechtigung (403). Dieses Werkzeug setzt die Realm-Rolle „superuser“ voraus. "
        + "Wurde sie gerade erst zugewiesen, ist einmal Ab- und Anmelden nötig — Rollen stehen im "
        + "Token und werden bei der Ausstellung festgeschrieben.";
      break;
    case 400:
      message = "Ungültige Eingabe (400). Bitte Gemeinschafts-ID (lange AT…-Nummer), Zählpunkt und "
        + "Zeitraum prüfen.";
      break;
    case 404:
      message = "Nicht gefunden (404). Gemeinschafts-ID prüfen — für diese EEG gibt es keinen "
        + "Datenbestand in energystore.";
      break;
    default:
      message = res.status >= 500
        ? `Serverfehler (${res.status}). Der Dienst konnte die Anfrage nicht verarbeiten; bitte später erneut versuchen.`
        : `Anfrage fehlgeschlagen (${res.status}).`;
  }

  return detail ? `${message} [Server: ${detail}]` : message;
}

// Text for a failed master-data save, shown in the edit dialogs.
export const saveFailedMessage = (e: unknown) =>
  `Speichern fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`

export interface RawDataDeleteResult {
  meteringPoint: string,
  affectedTimesteps: number,
  sumKwh: number,
  deleted: boolean,
}