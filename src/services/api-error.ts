export class APIError extends Error {
  status: number;
  code: number;
  // the text the backend sent along with a refusal, if any (admin-backend answers {"message": ...}, cut to 200 characters).
  // PortalService errors keep "<status> <statusText>" in `message`; the text of the backend is only here.
  detail?: string;

  constructor(status: number, code: number, message: string, detail?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.detail = detail;

    Object.setPrototypeOf(this, APIError.prototype);
  }
}
