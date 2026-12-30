### Added (contract with eegfaktura-admin-backend)
- **"EEG Accounts" sends the mail to set the password again** (platform#325): accounts with the state "Passwort noch
  nicht gesetzt" have the button "Mail erneut senden". The person gets a new link, valid for 3 days; the page says
  when the mail could not be sent. Needs `POST /eeg/passwordMail` in admin-backend: deploy admin-backend first.
