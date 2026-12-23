### Added (contract with eegfaktura-backend)
- **Bulk change: member number with leading zeros** (platform#318): with „aus Mitgliedsnummer kopieren“ the new select
  „Mitgliedsnummer auffüllen“ pads the member number with zeros to 2–10 digits (`MIT` + 7 → `MIT0007`); the example and
  the summary above the apply button show it. Sends `padLength` only when padding. New hint `H11` „nicht aufgefüllt“
  (member number with other characters than digits, taken as stored). Needs eegfaktura-backend with `padLength`;
  an older backend refuses the rule (400).
