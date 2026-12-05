import {EegMember} from "./eeg.model";
import {labelOrValue} from "./displayLabels";

type SettlementInterval = EegMember["settlementInterval"]

// Shown in the EEG details. The interval is changed only in eegfaktura-web (platform#230).
const SETTLEMENT_LABELS: Record<SettlementInterval, string> = {
  MONTHLY: "Monatlich",
  QUARTER: "Vierteljährlich",
  BIANNUAL: "Halbjährlich",
  ANNUAL: "Jährlich",
}

// Unknown or missing values are shown as they are.
export const settlementLabel = labelOrValue(SETTLEMENT_LABELS)
