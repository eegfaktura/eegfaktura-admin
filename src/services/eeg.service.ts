import {
  AccountResult,
  AccountSearch,
  AccountUser,
  AccountView,
  EegMember,
  EegParticipant,
  EegRegister,
  EegRegistered,
  GridOperator,
  PontonRegister,
  PontonRegisterResponse
} from "../model/eeg.model";
import {AuthService} from "./auth.service";
import {APIError} from "./api-error";
import {PortalService} from "./portal.service";
import {BulkChangeService} from "./bulkchange.service";

const ADMIN_API_SERVER = import.meta.env.REACT_APP_ADMIN_SERVER_URL;

export {APIError};

// A failed answer as APIError: the admin-backend's {code, message}, otherwise code 500 and the status text.
const toApiError = (response: Response, body: string): APIError => {
  try {
    const bodyData = JSON.parse(body);
    if (bodyData.code) {
      return new APIError(response.status, bodyData.code, bodyData.message ? bodyData.message : response.statusText);
    }
  } catch (e) {
    // no JSON body
  }
  return new APIError(response.status, 500, response.statusText);
}

interface IApi {
  eegService: EegService
  portalService: PortalService
  bulkChangeService: BulkChangeService
}

export const Api = {} as IApi


export class EegService {

  public constructor(private authService: AuthService) {
  }


  private async getUser() {
    return this.authService.getToken()
  }
  private async withSecureHeaders(headers: Record<string, string>, tenant?: string) {
    const token = await this.getUser()
    let secHeaders: Record<string, string> = { 'Authorization': `Bearer ${token}`}
    if (tenant) {
      secHeaders = {"tenant": tenant, ...secHeaders}
    }
    return { ...secHeaders, ...headers}
  }

  private async handleErrors(response: Response) {
    if (!response.ok) {
      throw toApiError(response, await response.text())
    }
    return response;
  }

  // Success is HTTP 200 up to admin-backend#59 and 201 since, with the same body; an empty body is a success without
  // the summary of the logins.
  async registerEeg(eeg: EegRegister): Promise<EegRegistered | undefined> {
    return await fetch(`${ADMIN_API_SERVER}/eeg/register`, {
      method: 'POST',
      headers: await this.withSecureHeaders({'Content-Type': 'application/json'}),
      body: JSON.stringify(eeg)
    }).then(this.handleErrors).then(async res => {
      const body = await res.text()
      return body ? JSON.parse(body) : undefined
    });
  }

  async getAccounts(tenant: string): Promise<AccountView[]> {
    return await fetch(`${ADMIN_API_SERVER}/eeg/accounts?tenant=${encodeURIComponent(tenant)}`, {
      method: 'GET',
      headers: await this.withSecureHeaders({}),
    }).then(this.handleErrors).then(res => res.json());
  }

  // The admin-backend answers with the result also for 400/500: it says why the account was not set up.
  async addAccount(tenant: string, user: AccountUser): Promise<AccountResult> {
    const res = await fetch(`${ADMIN_API_SERVER}/eeg/account?tenant=${encodeURIComponent(tenant)}`, {
      method: 'POST',
      headers: await this.withSecureHeaders({'Content-Type': 'application/json'}),
      body: JSON.stringify(user),
    })
    const fallback: AccountResult = {email: user.email, status: "failed", message: res.statusText || `HTTP ${res.status}`}
    try {
      const body = await res.json()
      // e.g. 403 {"error": …}: no result, so it failed
      return body && typeof body.status === "string" ? body as AccountResult : fallback
    } catch (e) {
      return fallback
    }
  }

  // The changes to an account: APIError 400/409/502 with the admin-backend's text means that nothing was changed.
  private async changeAccount(path: string, body: object): Promise<void> {
    await fetch(`${ADMIN_API_SERVER}/eeg/${path}`, {
      method: 'POST',
      headers: await this.withSecureHeaders({'Content-Type': 'application/json'}),
      body: JSON.stringify(body),
    }).then(this.handleErrors)
  }

  // Sends the mail to set the password again.
  async resendPasswordMail(tenant: string, username: string): Promise<void> {
    await this.changeAccount(`passwordMail?tenant=${encodeURIComponent(tenant)}`, {username})
  }

  // Takes the community from the account; its other communities stay.
  async removeAccount(tenant: string, username: string): Promise<void> {
    await this.changeAccount(`account/remove?tenant=${encodeURIComponent(tenant)}`, {username})
  }

  async lockAccount(username: string, locked: boolean): Promise<void> {
    await this.changeAccount("account/lock", {username, locked})
  }

  async updateAccount(username: string, user: AccountUser): Promise<void> {
    await this.changeAccount("account/update", {username, ...user})
  }

  // Accounts of all communities by name, e-mail or username (3 characters at least)
  async searchAccounts(text: string): Promise<AccountSearch> {
    return await fetch(`${ADMIN_API_SERVER}/eeg/accounts/search?q=${encodeURIComponent(text)}`, {
      method: 'GET',
      headers: await this.withSecureHeaders({}),
    }).then(this.handleErrors).then(res => res.json());
  }

  async registerPonton(ponton: PontonRegister): Promise<PontonRegisterResponse> {
    const res = await fetch(`${ADMIN_API_SERVER}/eeg/ponton`, {
      method: 'POST',
      headers: await this.withSecureHeaders({
        'Content-Type': 'application/json'
      }),
      body: JSON.stringify(ponton)
    })
    // The outcome is {status, message} in the body: up to admin-backend#59 always with HTTP 200, since then with
    // HTTP 400 (communication MAIL/NONE) or 502 (Ponton failed). Both read the same.
    const body = await res.text();
    let data: PontonRegisterResponse | undefined;
    try {
      const parsed = JSON.parse(body);
      data = typeof parsed === "object" && parsed !== null ? parsed : undefined;
    } catch (e) {
      data = undefined;
    }
    const outcome = typeof data?.status === "number" && (res.ok || res.status === 400 || res.status === 502);
    if (!res.ok && !outcome) {
      // not an outcome of the registration (e.g. the auth middleware or a gateway): as every other call
      throw toApiError(res, body);
    }
    if (data === undefined) {
      throw new APIError(res.status, 500, "Ponton-Registrierung: ungültige Antwort vom Server");
    }
    if (outcome && (!res.ok || data.status < 200 || data.status > 299)) {
      throw new APIError(res.status, data.status,
        `${data.message || "Ponton-Registrierung fehlgeschlagen"} (Registrierung bei Ponton evtl. bereits erfolgt; ein erneuter Versuch kann "bereits registriert" melden.)`);
    }
    return data;
  }
  // The body of a 200 answer; any other success status (204...) has none: undefined.
  private async getJson<T>(path: string): Promise<T | undefined> {
    return await fetch(`${ADMIN_API_SERVER}${path}`, {
      method: 'GET',
      headers: await this.withSecureHeaders({}),
    }).then(this.handleErrors).then(async res => {
      if (res.status === 200) {
        return await res.json();
      }
    });
  }

  async getEeg(): Promise<EegMember[]> {
    return (await this.getJson<EegMember[]>("/vfeeg/eeg")) ?? []
  }

  async getParticipants(tenant: string): Promise<EegParticipant[]> {
    return (await this.getJson<EegParticipant[]>(`/vfeeg/participants?tenant=${encodeURIComponent(tenant)}`)) ?? []
  }

  async getOperators(): Promise<GridOperator[]> {
    return (await this.getJson<GridOperator[]>("/vfeeg/operators")) ?? []
  }
}
