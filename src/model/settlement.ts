import {EegMember} from "./eeg.model";
import {labelOrValue} from "./displayLabels";

type SettlementInterval = EegMember["settlementInterval"]

// Shown in the EEG details, offered in the registration form and read from the member list. The interval of an
// existing community is changed only in eegfaktura-web (platform#230).
const SETTLEMENT_LABELS: Record<SettlementInterval, string> = {
  MONTHLY: "Monatlich",
  QUARTER: "Vierteljährlich",
  BIANNUAL: "Halbjährlich",
  ANNUAL: "Jährlich",
}

export const SETTLEMENT_OPTIONS = Object.entries(SETTLEMENT_LABELS).map(([key, value]) => ({key, value}))

// The interval for a label of the member list, case-insensitive; MONTHLY if unknown.
export const settlementFromText = (text: string): SettlementInterval =>
  (Object.keys(SETTLEMENT_LABELS) as SettlementInterval[]).find(k => SETTLEMENT_LABELS[k].toLowerCase() === text.toLowerCase()) ?? "MONTHLY"

// Unknown or missing values are shown as they are.
export const settlementLabel = labelOrValue(SETTLEMENT_LABELS)
