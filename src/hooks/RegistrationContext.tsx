import React, {createContext, FC, ReactNode, useState} from "react";
import {AccountInfo, AccountUser, EegRegister, GridOperator} from "../model/eeg.model";
import {useSelector} from "react-redux";
import {selectGridOperators} from "../redux/features/eegStateSlice";
import {areaFromText} from "../model/area";
import {settlementFromText} from "../model/settlement";

const fieldTransformer = {
  "street": "Straße",
  "street_nr": "Nr.",
  "city": "Ort",
  "zip": "PLZ",
  "settlementInterval": "Abrechnungs-zeitraum",
  "settlement": "",
  "firstname": "Vorname",
  "lastname": "Nachname",
  "email": "E-Mail",
  "phone": "Telefon",
  "area": "Lokal/Regional\r\nBEG/GEA",
  "allocation": "Verteilung",
  "operator_id": "Kennung Netzbetreiber",
  "community_id": "GemID",
  "tenant": "RC-Nummer",
  "name": "Name der EG",
  "iban": "IBAN",
  "owner": "Kontoinhaber",
  "bank_name": "Kontoinhaber",
}

// The form of a new community: the pages and the Excel import start from it.
export const initialEeg: EegRegister = {
  tenant: "", rcNumber: "", communityId: "", online: false, name: "", settlement: "", description: "",
  user: {firstname: "", lastname: "", email: "", username: "", password: "", confirmPassword: ""},
  businessInfo: {legal: "verein", settlementInterval: "MONTHLY"},
  grid: {id: "", name: "", area: "LOCAL", allocation: "DYNAMIC"},
  pontonInfo: {
    host: "",
    password: "",
    username: "",
    port: 0,
    confirmPassword: "",
    domain: "edanet.at",
    pontonCommType: "NONE"
  },
  accountInfo: {iban: "", sepa: false, owner: ""} as AccountInfo,
  contact: {
    street: "",
    city: "",
    zip: "",
    streetNumber: "",
    phone: "",
  },
  accounts: [],
}

// Excel's notation for text in a CSV, ="0664123": read as written (raw), so unwrapped here
const unwrapExcelText = (s: string) => {
  const wrapped = /^="([\s\S]*)"$/.exec(s)
  return wrapped ? wrapped[1].replace(/""/g, '"').trim() : s
}

// Column headers vary between list versions ("E-Mail" / "EMail", line breaks LF / CRLF): compare without
// case, white space and hyphens
const normalizeHeader = (h: string) => unwrapExcelText(h.trim()).toLowerCase().replace(/[\s-]/g, "")
export const cell = (row: Record<string, any>, header: string) => {
  const key = Object.keys(row).find(k => normalizeHeader(k) === normalizeHeader(header))
  return key === undefined ? undefined : row[key]
}
const text = (v: any) => {
  if (v === undefined || v === null) return ""
  return unwrapExcelText(String(v).replace(/\r\n?/g, "\n").trim())
}

const accountFrom = (row: Record<string, any>, prefix: string): AccountUser => ({
  firstname: text(cell(row, `${prefix}\nVorname`)),
  lastname: text(cell(row, `${prefix}\nNachname`)),
  email: text(cell(row, `${prefix}\nE-Mail`)),
})

// Logins from the member list (platform#166): the main account, or the contact if it is empty, and the further
// accounts 1–3 that have an e-mail. All get the same rights. A list without any account: none, the contact gets
// the login as before (with the username computed here).
export const excelAccounts = (row: Record<string, any>): AccountUser[] => {
  const main = accountFrom(row, "Hauptaccount")
  const contact: AccountUser = {
    firstname: text(cell(row, fieldTransformer.firstname)),
    lastname: text(cell(row, fieldTransformer.lastname)),
    email: text(cell(row, fieldTransformer.email)),
  }
  const further = [1, 2, 3].map(i => accountFrom(row, `Nebenaccount ${i}`)).filter(a => a.email)
  if (!main.email && further.length === 0) return []
  return [main.email ? main : contact, ...further].filter(a => a.email)
}

const calculateUsername = (firstname: string, lastname: string) => (lastname.slice(0,6)+firstname.slice(0,3)).toLowerCase()

// new communities only with dynamic allocation (platform#229, E6): an empty cell, "dynamisch", "dynamic" (any case)
// give DYNAMIC; "statisch" or anything else gives "", which the form reports as an error of the row
export const normalizeAllocation = (s?: string): EegRegister["grid"]["allocation"] =>
  ["", "dynamisch", "dynamic"].includes((s ?? "").trim().toLowerCase()) ? "DYNAMIC" : ""

// keys and short forms ("EEG lokal"), any case; an empty cell stays LOCAL; an unknown type gives "", which the form
// reports as an error of the row (platform#229)
export const normalizeArea = (s?: string): EegRegister["grid"]["area"] =>
  !s?.trim() ? 'LOCAL' : areaFromText(s) ?? ''

// GEA, P2P and EVA need no legal entity, a contract between the participants is enough (platform#287); all other types
// keep Verein as before
export const legalForArea = (area: EegRegister["grid"]["area"]): EegRegister["businessInfo"]["legal"] =>
  area === "GEA" || area === "P2P" || area === "EVA" ? "keine" : "verein"

const eegFromRow = (data: Record<string, any>, operators: GridOperator[]): EegRegister => {
  const area = normalizeArea(text(cell(data, fieldTransformer.area)))
  const operatorId = text(cell(data, fieldTransformer.operator_id))
  return {
    tenant: text(cell(data, fieldTransformer.tenant)),
    rcNumber: text(cell(data, fieldTransformer.tenant)),
    communityId: text(cell(data, fieldTransformer.community_id)),
    online: false,
    name: text(cell(data, fieldTransformer.name)),
    settlement: text(cell(data, fieldTransformer.settlementInterval)),
    description: text(cell(data, fieldTransformer.name)),
    user: {
      firstname: text(cell(data, fieldTransformer.firstname)),
      lastname: text(cell(data, fieldTransformer.lastname)),
      email: text(cell(data, fieldTransformer.email)),
      username: calculateUsername(text(cell(data, fieldTransformer.firstname)), text(cell(data, fieldTransformer.lastname))),
      password: "",
      confirmPassword: ""
    },
    businessInfo: {
      legal: legalForArea(area),
      settlementInterval: settlementFromText(text(cell(data, fieldTransformer.settlementInterval)))
    },
    grid: {
      id: operatorId,
      name: operators.find(o => o.id === operatorId)?.name || "",
      area,
      allocation: normalizeAllocation(text(cell(data, fieldTransformer.allocation)))
    },
    pontonInfo: {
      host: "",
      password: "",
      username: "",
      port: 0,
      confirmPassword: "",
      domain: "edanet.at",
      pontonCommType: "NONE"
    },
    accountInfo: {iban: text(cell(data, fieldTransformer.iban)), sepa: false, owner: text(cell(data, fieldTransformer.owner))} as AccountInfo,
    contact: {
      street: text(cell(data, fieldTransformer.street)),
      city: text(cell(data, fieldTransformer.city)),
      zip: text(cell(data, fieldTransformer.zip)),
      streetNumber: text(cell(data, fieldTransformer.street_nr)),
      phone: text(cell(data, fieldTransformer.phone)),
    },
    accounts: excelAccounts(data),
  }
}

interface RegistrationState {
  eeg: EegRegister;
  excelFile: string | null;
  reset: () => void;
  next: () => void;
  hasNext: boolean;
  prev: () => void;
  hasPrev: boolean;
  isExcelLoaded: boolean;
  onLoad: (f:string, d:Record<string, any>[]) => void;
}

const initialState = {
  eeg: initialEeg,
} as RegistrationState;

export const RegistrationContext = createContext(initialState)

const RegistrationProvider: FC<{children: ReactNode}> = ({children}) => {
  // the Excel list: row 0 is the header, rows 1 and 2... the first EEG is row 2; index is the row shown
  const [list, setList] = useState<{file: string, rows: Record<string, any>[], index: number} | null>(null);
  const [eeg, setEeg] = useState(initialEeg);

  const operators = useSelector(selectGridOperators)

  const show = (file: string, rows: Record<string, any>[], index: number) => {
    setList({file, rows, index})
    setEeg(eegFromRow(rows[index], operators))
  }

  const clear = () => {
    setList(null)
    setEeg(initialEeg)
  }

  const hasNext = list !== null && list.index + 1 < list.rows.length
  const hasPrev = list !== null && list.index > 2

  const next = () => {
    if (list && hasNext) show(list.file, list.rows, list.index + 1)
  }

  const prev = () => {
    if (list && hasPrev) show(list.file, list.rows, list.index - 1)
  }

  // after a registration: on to the next EEG of the list, or back to the empty form
  const reset = () => hasNext ? next() : clear()

  const onLoad = (fileName: string, data: Record<string, any>[]) => {
    if (data.length < 3) {
      alert("Keine EEG gefunden: die Liste braucht eine Kopfzeile, zwei weitere Zeilen und dann eine Zeile je EEG.")
      return
    }
    show(fileName, data, 2)
  }

  return (
    <RegistrationContext.Provider value={{eeg, excelFile: list?.file ?? null, reset, next, hasNext, prev, hasPrev, isExcelLoaded: list !== null, onLoad}}>
      {children}
    </RegistrationContext.Provider>
  )
}

export default RegistrationProvider