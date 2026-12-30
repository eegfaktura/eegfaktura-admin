### Added (contract with eegfaktura-admin-backend)
- **"EEG Accounts" sends the mail to set the password again** (platform#325): accounts with the state "Passwort noch
  nicht gesetzt" have the button "Mail erneut senden". The person gets a new link, valid for 3 days; the page says
  when the mail could not be sent.
- **The accounts of EEG administrators can be managed without Keycloak** (platform#326). On "EEG Accounts" an account can
  be changed (name, e-mail), locked and unlocked, and its access to an EEG can be removed; each dialog names the EEGs
  concerned, and removing the last account of an EEG shows a warning. The new tab "Account suchen" finds accounts of all
  EEGs by name, e-mail or username. Support accounts are shown but cannot be changed.
- When an account is created but the mail to set the password could not be sent, the page and the registration of an EEG
  say so.
- Deploy admin-backend first: the page needs its new routes and the fields `tenants` and `protected` of `/eeg/accounts`. For a rollback the other way round: eegfaktura-admin first.

### Changed
- "EEG Accounts" shows a locked account as "gesperrt" (before: "deaktiviert") and how many EEGs an account has.
