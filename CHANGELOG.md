# Changelog

All notable changes to **eegfaktura-admin (admin frontend)** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and
versioning follows the deployment release tags. Detailed diffs stay in the `git log`;
this changelog highlights the changes relevant for overview and operations.

Changes that are merged but not released yet are in `changelog.d/` (one file per pull request, see its
README); the release moves them here.

## [Unreleased]

## [1.10.0] – 2026-12-27

### Added (contract with eegfaktura-backend)
- **Bulk change: member number with leading zeros** (platform#318): with „aus Mitgliedsnummer kopieren“ the new select
  „Mitgliedsnummer auffüllen“ pads the member number with zeros to 2–10 digits (`MIT` + 7 → `MIT0007`); the example and
  the summary above the apply button show it. Sends `padLength` only when padding. New hint `H11` „nicht aufgefüllt“
  (member number with other characters than digits, taken as stored). Needs eegfaktura-backend with `padLength`;
  an older backend refuses the rule (400).

### Changed
- **CHANGELOG entries as one file per pull request in `changelog.d/`** (decided 2026-12-14): pull requests no longer
  conflict at `[Unreleased]`; the release folds the files into this CHANGELOG (format in `changelog.d/README.md`). CI
  skips commits that change only `CHANGELOG.md` and `changelog.d/` (release pull requests), as before for
  `CHANGELOG.md` alone.

## [1.9.1] – 2026-12-13

### Fixed
- **Supply-gap dialog shows the backend's own reason** (platform#310/#311, review finding 12): the error of a refused
  `/admin/master/update` carries the `message` the backend sent (needs admin-backend with #66; the text is kept in
  `APIError.detail`, the error text stays "<status> <text>"). The dialog shows it instead of one fixed text for every 400
  (e.g. overlap, gap reaching into an active period). Without a message (older admin-backend) the status decides: 404
  "Lücke nicht gefunden – bitte neu laden", 400 "Ungültige Eingabe – bitte Zeitraum prüfen", 501 "Diese Änderung kennt das
  Backend nicht – bitte Backend aktualisieren" (the former text "Das Backend unterstützt das Ändern von Lücken noch nicht."
  was misleading). The message is used for 400 and 404 only, cut to 200 characters; other statuses use the fallbacks.
  Other edit dialogs show the same texts as before. Deploy order: backend#199, admin-backend#66, admin#107.

## [1.9.0] – 2026-12-13

### Added
- **Support can change or delete a stored supply gap of a metering point** (platform#311, needs admin-backend and backend
  #311, backend#196): the metering point table of a member has a column "Lücken" ("TT.MM.JJJJ – TT.MM.JJJJ", separated by
  ", "); a click opens the dialog "Versorgungslücken – <Zählpunkt>" with von/bis per gap, "Speichern" and "Löschen"
  (after a confirmation). It sends `SUPPLYGAP` via `/admin/master/update`; a refused change (400, 404, 501) is shown as a
  readable message. No new gap can be added. Roll out after admin-backend and backend.

### Changed
- **CI: the security scan restores the sbt cache** (shared `security-scan.yml`, synced from eegfaktura-testbench). Its
  "Build dependencies" job started sbt without a cache and fetched sbt and the build's plugins from Maven Central on every
  run (HTTP 429 in eda-xp on 2026-12-06); it now restores the repository's sbt cache, read only. The m2 cache key also
  follows `project/build.properties` and `project/*.scala` (W-261028-mm7). Without `build.sbt` nothing changes.
- **CI: the security scan also runs for a commit that changes only the CHANGELOG** (shared `security-scan.yml`).
  Such a commit skipped the whole scan, the secret scan included, and the next push's range starts after it; release
  commits still build no image (`rolling-release.yml`). The scan results kept for the CI report now carry the line numbers
  of misconfigurations (W-261207-mm2) and no scan metadata; the secrets summary names the range step's outcome.

## [1.8.0] – 2026-12-06

### Security
- **React Router 7** (`react-router` 7.18.7, published 2026-11-24, MIT) instead of `react-router-dom` 6.30.6, which
  gets no further fixes. Closes GHSA-x8j4-g9rr-8j87 (ReDoS in route matching; only the tab that opens a
  crafted address can hang, no server is affected) and GHSA-7m2v-44vx-v55w (open redirect via `redirect()`, not used by admin). Imports
  now come from `react-router`; admin uses no data router, so the routes and links behave as before. New transitive
  packages: `cookie` 1.1.1, `set-cookie-parser` 2.7.3 (MIT); `@remix-run/router` and `react-router-dom` are gone.

### Fixed
- **A cancelled edit of a metering point no longer stays in the grid cell** (CQ 261205-mm3-1): the dialog for the
  process state and the dates starts from the current values at every opening; before, the cell kept the cancelled
  input for the next opening. If the grid operators cannot be loaded, the registration pages that use them say so
  (CQ 261205-mm3-15) instead of an empty selection without a reason.
- **The registration form is empty again after a registration** (admin 261205-mm4): after a successful registration, and after
  any error except „EEG exists“, the form of a community that was typed by hand kept all values including the passwords.
- **An answer without a body no longer breaks the lists** (admin 261205-mm5): a success status other than 200 (e.g. 204 for
  the grid operators) gave `undefined`, and the Excel import of the registration then failed; the lists are empty then.

### Changed
- **Code quality, full review of December** (CQ 261205-mm3-1, -2, -4 to -7, -10 to -14, -16 to -22): no behaviour
  change beyond what is named here. The OIDC provider keeps only what it uses (the unused second configuration, empty
  handlers and `isEnterprise` are gone; the sign-in works as before). One `DayPickerField` and one dialog with one form
  per edit of a metering point (instead of one form per grid cell and JSX kept in the store); the dates of a meter
  are typed as epoch ms, as the admin-backend sends them, and are sent as before. The menu is marked from the router
  (`NavLink`, `useMatch`); the Redux slice for the open page and `PageWrapper` are gone. `RegistrationContext` holds the
  Excel list once (no derived state, no unused functions), the registration defaults, the settlement interval texts, the
  status snackbar and the tenant-from-RC-number effect exist once; `IbanInput` builds on `FormInput`, the search field is
  one component (the spacing of the member search bar follows the community search, it still fills the bar). The registration request no longer
  carries fields the admin-backend does not read (`settlement`, `pontonInfo.host`, `pontonInfo.port`,
  `pontonInfo.confirmPassword`). `EegService.getParticipants` encodes the tenant in the URL (no difference for valid
  tenants). CRA leftovers outside `src` (manifest, `index.html`, README facts, unused `@maskito/kit`) cleaned up;
  tests stub services and build stores one way.

- **Code quality, December review** (CQ 261205-mm1-1, -4, -6 to -15): bulk change and „Abgleich von RC000000“ share
  one error description (each with its own words, unchanged) and one CSV writer; `num`/`todayIso` in
  `src/pages/ops/format.ts`; the DataGrid takes its German texts only from the theme (`src/theme.ts`); unused service
  helpers, a duplicated label table and state copy removed. The selects of the registration form are now linked to
  their labels (screen readers name them). Tests: shared helpers in `src/testUtils.ts`, zustand stores reset in
  `setupTests.ts`, queries by role instead of MUI classes; every error text of both pages pinned word for word. No
  text or behaviour visible to users changes otherwise.
- **Registration and Ponton read admin-backend's real HTTP status** (eegfaktura-admin-backend#59, CQ admin-backend
  261205-mm2-3/-6): registration succeeds with 200 or 201 and shows the per-login summary also for a login that
  failed (formerly code 510); a refused registration (new HTTP 502, old 400 with code 501/502) shows the
  admin-backend's message as an error (the old 400/502 was a warning); Ponton shows the same message for an outcome
  in an HTTP 200 body (old) or as HTTP 400/502 (new). Works with the admin-backend before and after #59. Deploy order:
  this admin first, then admin-backend#59 (an older admin loses the login summary and the Ponton messages with #59).

## [1.7.0] – 2026-12-01

### Added
- **Page „Abgleich von RC000000“** (bank data of the communities; konzept-bankdaten-plattform-gemeinschaft.md), next to „Massenänderung“, for the
  platform community VFEEG (RC000000) only, without a choice: „Vorschau“ shows the counts and one row per member with
  the meter name, the IBAN bisher → neu (shortened) and the result („wird übernommen“, „schon gleich“ folded, „bleibt –
  Gemeinschaft hat kein Konto“, „nicht zuordenbar“ with the reason), and warns where a member pays by direct debit
  and its IBAN changes; a community whose IBAN fails the check shows „hat kein gültiges Konto“. „Liste (CSV)“
  downloads the rows „kein Konto“ and „nicht zuordenbar“ without IBANs; „N übernehmen“ applies the rows „wird
  übernommen“ after „Vorschau … geprüft“ and reports rows changed since the preview. Needs eegfaktura-backend
  with `/bulkchange/bankdata/*` (contract fixtures `src/services/__fixtures__/bulkchange/bankdata.*.json`); roll out
  the backend first.

## [1.6.0] – 2026-11-29

### Added
- **Legal form „Keine“** (platform#287): the registration offers „Keine“ (`keine`) besides Verein, Genossenschaft and
  Gesellschaft, for communities without a legal entity (GEA, P2P, EVA). Needs eegfaktura-admin-backend and
  eegfaktura-backend with `keine`; before that, registering with „Keine“ fails.

### Changed
- **Registration: legal form from the type** (platform#287): type GEA, P2P or EVA presets „Keine“ instead of „Verein“, all
  other types „Verein“ – for a row of the member list and when the type is chosen or corrected in the form, until the
  legal form is chosen by hand. Release after eegfaktura-backend and eegfaktura-admin-backend with `keine`: before,
  every GEA/P2P/EVA row of an import fails to register.

## [1.5.0] – 2026-11-24

### Added
- **Bulk change: value from file** (konzept-massenaenderungen.md, Teil 2). New action „Wert aus Datei“ for the
  mandate reference and the mandate date: the support downloads the template `public/vorlage-massenaenderung.xlsx`
  (columns Mitgliedsnummer, Name, Mandatsreferenz, Mandatsdatum; numbers and references as text, the date as date),
  fills it in and loads it (XLSX, XLS or CSV; the columns are found by their headers, a missing one is named). A
  summary counts rows, rows without value or number and duplicate numbers; a cell over 100 characters is refused with
  its row number. The file is read in the browser only; backend gets number and value of the rule's field. Date cells
  (also of 1904 workbooks) and `T.M.JJJJ` become `JJJJ-MM-TT`, a formatted number is taken as Excel shows it
  (`0007`), an error cell (`#N/A`) is empty. The preview shows „unverändert: nicht in der Datei“, the errors F7/F8,
  the new hint H10 (blank in the reference) and the numbers of the file without a member of the community (also in
  the CSV of „alle“). At most 5,000 rows with a value.

### Changed
- The Excel upload of the registration and the bulk change template read files through one helper
  (`src/components/common/readWorkbook.ts`: UTF-8 CSV, cells of text formats as written); no change for the upload.
- The rule form updates the form from its current state (a file read ends after an await and must not bring back an
  older form).

### Contract
- Sends the action `FROM_FILE` with `values`; reads `counts.unchangedNotInFile`, `notFound` (both may be missing),
  the class `UNCHANGED_NOT_IN_FILE`, F7/F8 and H10; F1 now allows blanks inside a reference. Needs the backend with this action (eegfaktura-backend, branch
  `feat/bulk-change-from-file`); an older one answers 400. Fixture copies `*.file.*.json`, source commit in their README.

## [1.4.0] – 2026-11-24

### Added
- **Page „Massenänderung“ for the VFEEG support** (konzept-massenaenderungen.md): one rule on one community —
  direct debit type, mandate reference (copy from the member number, optionally with fixed text before/after, or
  clear), mandate date, member tariff, metering point tariff (per direction; tariffs chosen from the community's
  active tariffs — members type EEG with the joining fee, metering points VZP/EZP by direction); condition all / only where empty / only
  where equal. Mandatory preview with counts, run hints L1–L3, filters and old → new per hit with errors F1–F6 and
  hints H1–H9 (German texts in admin, backend sends codes); CSV download on click of the rows of the current filter, named in
  the file name (UTF-8 with BOM, `;`, formula cells neutralised, no IBAN); apply only after „Vorschau geprüft“;
  result with written and skipped hits. No undo: a wrong run is corrected with a new one.

### Contract
- **admin calls eegfaktura-backend directly from the browser** under `/api/bulkchange/…` (`GET communities`,
  `GET tariffs`, `POST preview`, `POST apply`; realm role `superuser`, community in the header `tenant`). New build variable
  `REACT_APP_API_SERVER_URL` (`/api`), dev proxy `/api` → backend port 9080. Needs backend with the bulk change
  (eegfaktura-backend#165) and the ingress rule `/api/bulkchange` on the admin host (gitops, platform,
  docker-compose); deploy order backend → ingress → admin. Fixtures copied from backend
  `api/testdata/bulkchange` (commit 27774b0) in `src/services/__fixtures__/bulkchange/`.

### Changed
- Dependabot (Docker base images): no more major updates (legacy system, replaced by v3 in the medium term; majors
  only for security reasons, decision 23.10.2026), patch and minor updates come in one weekly grouped PR, new versions
  only after a 7-day cooldown. Security updates for the language ecosystems are unaffected.
- **CI: no image build for a commit that only changes `CHANGELOG.md`** (platform#239): pushes and pull requests whose
  only change is the CHANGELOG, such as the release PR, skip the image build and the checks (PR checks, security
  scan, Snyk Code; the weekly schedules still run). Tag pushes still build. A release promotes
  the image of the last commit before the release PR; it has the same content.
- **The admin tool speaks German** (design review B1, B3, B4): the edit dialogs ("Speichern" / "Abbrechen", titles
  such as "Mitglied bearbeiten", "Prozessstatus ändern"), the menu ("Registrierung", "EEG registrieren", "Ponton
  Verbindung", "Gemeinschaften" for the former "Portal Manager"; "EEG Accounts" stays, the 409 message of
  admin-backend names it), grid headers and labels of the portal, the buttons of the registration ("Zurück",
  "Weiter", "Registrieren"; Ponton: "Speichern"), the Excel upload and its alerts, the start error. MUI and the
  DataGrid and the date pickers use the German locale (pagination, filter, column menu, picker texts). The grids show
  the process state as "Aktiv" / "Inaktiv" and the member type as "Privat" / "Unternehmen" (display only). Routes,
  field keys and API values are unchanged.
- **Menu** (B9, B10): the group "Betrieb" above "Energiedaten löschen" (a route sets it with
  `sidebarProps.subheader`; entries added after it fall under it), submenu entries indented, the open page marked
  with `aria-current="page"`, a working hover colour, brand "eegFaktura Admin". The start address `/` opens the
  portal.
- **Look** (B2, B11, B12, B13): white text on the primary colour (before grey, too little contrast; changes all
  contained buttons and bars), the page headings of "EEG Accounts", "Ponton Verbindung", "Energiedaten löschen" and
  of the first registration step (CommonEegProperties) as h1 with the theme's typography (Accounts and Ponton also
  with the theme's padding; the later registration steps keep their h2), neutral placeholders in the registration
  ("Kurzname der EEG"), a wider list of communities in the portal (fits at 1366px).

### Fixed
- **Empty date cells of a meter showed today** (admin 261124-mm1, B5): the columns "Aktiv" and "Inaktiv" in the
  portal formatted a missing date as the current day. An empty value is an empty cell now; dates show as DD.MM.YYYY
  (before DD/MM/YYYY).
- **Portal: loading, empty and error states** (B7): a progress indicator while the communities load, "Keine
  Gemeinschaften", an error message when loading fails (before an empty page and an uncaught rejection; a list
  loaded before stays with the note that it is not up to date), "Keine Mitglieder" for an EEG without members and
  "Keine Treffer für „…“" for a search without hits.
- **Keyboard and screen reader** (B6): the community cards are buttons (Tab, Enter), the edit buttons of the grid
  cells are named after their column (before all "directions"), the radio groups have real labels, the search
  fields are named, the arrows of the Excel list are named.
- **Long pages** (B8): the main area scrolls and keeps its background.
- **Portal: members of the community chosen before** (admin 261124-mm2): when loading the members of another
  community failed, the members of the one chosen before stayed under the new name. The list is cleared on every
  change, a failed load shows "Mitglieder konnten nicht geladen werden." with a button "Neu laden", and a late answer
  for a community that is no longer chosen is dropped.

## [1.3.0] – 2026-11-06

### Added
- **Peer-to-Peer and Eigenversorgung** (vfeeg-development/eegfaktura-platform#229, part 2): "Region" in the EEG
  registration also offers "P2P" and "EVA" (stored as `P2P` / `EVA`), and the EEG details of the portal show them with
  these short forms. Needs admin-backend with P2P/EVA; deploy order: eda-xp → backend → billing, admin-backend →
  admin, web → operator SQL.

### Changed
- **Excel registration: an unknown type is an error of the row** (platform#229, E8). The area column accepts the
  values and the short forms of all six types, in any case and trimmed (e.g. "p2p", "EVA", "eeg regional"), and the
  further spellings "Lokal" → `LOCAL`, "Gemeinschaftliche Erzeugungsanlagen" → `GEA`, "Bürgergemeinschaften" and
  "Bürgerenergiegemeinschaft" → `BEG`, "Peer-to-Peer" → `P2P`, "Eigenversorgung" and "Eigenversorger" → `EVA` (the
  select keeps the short forms); an empty cell stays `LOCAL` as before. Any other value no longer becomes `LOCAL`: the select "Region" stays empty and shows "Typ der
  Gemeinschaft unbekannt, bitte wählen", "Next" does not go on, and a row is not sent until a type is chosen (also
  when the row was switched to on a later step: a message and back to "Allgemein", instead of a rejected request and
  the jump to the next row of AD-CQ-2).
- **New communities only with dynamic allocation** (platform#229, E6): "Verteilung" in the registration offers only
  "Dynamisch". In the Excel list an empty cell, "dynamisch" or "dynamic" (any case) gives `DYNAMIC`; "statisch" (before:
  `STATIC`) or any other value is an error of the row like an unknown type: the select stays empty with "Neue
  Gemeinschaften können nur mit dynamischer Aufteilung registriert werden.", "Next" does not go on and nothing is
  sent until "Dynamisch" is chosen. Existing communities are not touched.
- **"Region" shows the short forms** "EEG lokal", "EEG regional", "GEA" and "BEG" (vfeeg-development/eegfaktura-platform#229,
  part 1): in the select of the EEG registration (before: Local, Regional, Gemeinschaftliche Erzeugungsanlagen,
  Bürgergemeinschaften) and in the EEG details of the portal (before: the stored value, e.g. `LOCAL`; an unknown value is
  still shown as it is). The stored values `LOCAL` / `REGIONAL` / `GEA` / `BEG` are unchanged. The Excel upload of the
  registration also accepts the short forms in the area column (any case, e.g. "EEG regional" → `REGIONAL`); before,
  they became `LOCAL`. (Other unknown values: see the Excel entry above.)

### Fixed
- **Excel registration: a CSV saved as UTF-8 without BOM keeps its umlauts.** Before, "Süd" became "SÃ¼d" (names,
  addresses, and spellings such as "Bürgerenergiegemeinschaft"). A CSV with BOM, a CSV that is no UTF-8 (e.g.
  Windows-1252 from Excel) and .xlsx/.xls files are read as before.
- **Portal: edits and the search in the participant list.** A metering-point change made while a search was active
  was lost once the search was cleared, and saving a participant showed the whole list again although the search
  text stayed. Edits now go to the loaded participants and the search is applied on top: a change keeps the search,
  and a participant edited so that it no longer matches the search drops out of the filtered list. The selected
  participant shows the saved values. Unchanged: switching the EEG clears the search, the text in the search field
  stays (AD-CQ-12).

### Removed
- **Portal: the settlement interval can no longer be changed here** (vfeeg-development/eegfaktura-platform#230). The
  edit button and the "Verrechnung" dialog in the EEG details are gone. The interval is changed only in eegfaktura-web,
  with the rules of platform#230: from the start of a period after the last final billing, only when everything
  before it is billed, not while a calculation runs, and every change is recorded. The admin tool cannot check
  billing and so cannot keep these rules. The EEG details still show the interval, now as "Abrechnungszeitraum" with
  the German value (Monatlich, Vierteljährlich, Halbjährlich, Jährlich) instead of "Settlement" and the stored value.
  The registration of a community still sets the first interval. Also removed with it: the generic edit dialog it
  used and the client call to `/admin/master/update/eeg` (admin-backend is unchanged).
- **Code-quality cleanup (review 2026-11-03), no visible change:** unused files (`keycloak.js`, the logout, home and
  portal-overview pages, the address and business registration steps, `EegContext`/`TenantProvider`, `assets/`,
  `logo.svg`, `reportWebVitals`, `colorConfigs`, `App.css`), an unused generic dialog store, model types copied from eegfaktura-web, unused participant state in
  Redux, the stepper's skip-step code, commented-out code, and the unused packages `keycloak-js`, `react-form-hook`,
  `react-lodash`, `lodash`, `yup`, `web-vitals` (+ their `@types`). Test and type packages and `typescript` moved to
  `devDependencies`. The dev proxies `/api` and `/cash` (no caller) are gone; `make all` has its `test` target. Tests
  no longer sleep 1 s, restore stubbed globals after each test and start with fresh shared stores.

### Security
- **brotli-libs 1.2.1-r0 in the image** (CVE-2026-111497, from the weekly base image scan): `caddy:2.11.7` ships 1.2.0
  and there is no newer Caddy image yet, so the Dockerfile updates the package.

## [1.2.3] – 2026-10-31

### Changed
- **Build: Vite + Vitest instead of create-react-app (`react-scripts` 5.0.1, unmaintained).** `npm start` / `npm run build`
  / `npm test` keep their names; the build still writes `build/` (with source maps), so the Dockerfile and the layout of the image
  are unchanged, and the runtime configuration (`/config/keycloak-config.json`, rendered by Caddy from `KEYCLOAK_*`) is
  untouched — no deployment change. The `.env*` variables keep their `REACT_APP_` prefix (now read through
  `import.meta.env`); the dev proxies moved from `src/setupProxy.js` to `vite.config.ts` (plus `/energystore`; port 3000
  is now strict). Tests run on Vitest (jsdom), unchanged in content, with coverage in CI (`@vitest/coverage-v8`). The
  ESLint gate of the CRA build is now `npm run lint` (`.eslintrc.cjs`: the rules of react-scripts' `react-app` config,
  without Flow; any warning fails) and a CI step. Type checks: the app without test types (`tsconfig.json`), the tests
  (`tsconfig.test.json`) and `vite.config.ts` (`tsconfig.node.json`), all in `npm run build`. Dropped: the
  `browserslist` (Vite's default targets: browsers with ES2020 support).
- **Excel upload of the EEG registration with SheetJS 0.20.3 (see Security):**
  - **Real `.xlsx` and `.xls` files: same values as before**, apart from line breaks and `="…"` (below). Column headers
    with a line break are still found (they are compared
    without white space).
  - **HTML saved as `.xls`** is read like a CSV, so the same rule applies to it: `0664123`, `12/3` and `TRUE` now stay as
    written (0.18.5: `664123`, `37228`, `true`).
  - **`.csv`: every cell is now read as the text in the file** (`XLSX.read` with `raw: true`). 0.20.3 alone would have
    turned house numbers into numbers (`12 a` → `0`, `12 / 3` → `37228`, `12:30` → `0.5208…`); these stay text as
    before. Three old errors of the CSV upload go away: `12/3` no longer becomes `37228`, `3-5` no longer `36955`
    (both read as dates), and `0664123` keeps its leading zero. Other values change the same way: `1,5`, `5%`, `1e5`,
    `TRUE` and long digit strings stay as written, where they used to be read as numbers or booleans.
  - **A line break inside a cell now arrives as LF in every format** (`text()` normalises it once). Before, `.xlsx` gave
    CRLF and a quoted CSV cell LF.
  - **Excel's text notation `="0664123"` is unwrapped as before** (`0664123`, also in the RC number column and in the
    column headers, `""` inside gives `"`). `raw: true` alone would keep it literally, so `text()` in `RegistrationContext` removes it, in every
    file format: a text cell of an `.xlsx` that literally holds `="…"` is unwrapped too.
  - **A formula in a CSV, such as `=A1` or `=1+1`, now shows literally.** 0.18.5 dropped such a cell, the field stayed
    empty. This comes with the version upgrade, not with `raw: true`.
  - Left open, unchanged (eegfaktura-dev tracking admin 261031-mm1): a `.csv` in UTF-8 **without** BOM shows umlauts wrongly (`Hauptstraße` → `HauptstraÃe`), as
    in 0.18.5; with a BOM they are correct.

### Fixed
- **A refused registration shows why** (261015-ca1). When the admin-backend refuses an EEG that exists (code 409), the
  page shows its message („EEG ist bereits registriert (Tenant …, RC-Nummer …). Es wurde nichts geändert; fehlende Logins oder Ponton über „EEG Accounts“ bzw. „Ponton Verbindung“ ergänzen.“) until it is
  closed, instead of „Error beim Anlegen des Mitglieds“, and keeps the form for a correction (it used to empty it, in Excel
  mode go on to the next sheet). Needs the admin-backend version that answers 409; before that nothing changes.
  Rollout order: admin-backend, then backend, then admin.
- **A picked date of a metering point no longer depends on the browser's time zone** (261005-ca3). „Aktiv seit“/„Inaktiv seit“
  went out as local midnight in epoch ms and the backend keeps the day of that moment in Europe/Berlin: in a browser
  further east the date came out one day early. They now go out as noon UTC of the picked day, which is that day in the
  backend for every browser zone; in Austria the saved date is the same as before. The format stays epoch ms (the
  entry's `YYYY-MM-DD` would be refused: `adminService.go` parses a number), so there is no contract change and no deploy
  order. A date that was not touched goes back as it came. A partly typed date now stays in the dialog with „Datum fehlt oder ist ungültig“ instead of going out as
  „NaN“, which the backend ignored (for INACTIVE it took today). Unchanged: a stored date is shown in the browser's zone.
- **EEG registration: the same file can be chosen again** (eegfaktura-dev tracking admin 261031-mm3). After an upload the
  file input kept its value, so choosing the same file a second time, for example after editing it, did nothing.
- **EEG registration: a list with fewer than three rows below the header gets a clear message** (eegfaktura-dev tracking
  admin 261031-mm2). It ended as „Failed to parse Excel file.“, although the file was fine. Now the message says that no
  EEG was found, and a list loaded before stays as it was. The check counts the rows, it does not look at their content.
- **Portal: a failed master-data save is shown instead of hidden** (eegfaktura-dev tracking admin 261005-ca1). The edit
  dialogs for metering points (process state, active/inactive since), participants and the EEG settlement closed before
  the request finished; a failed save gave no message, the metering-point editors silently reset the form. Now the
  dialog waits for the save, closes only when it went through, and otherwise stays open with the error
  („Speichern fehlgeschlagen: <HTTP status>“); the metering-point editors still reset the form, now with that error.
  Every 2xx answer counts as success (before, any 2xx other than 200 passed `undefined` on to the table). A refused
  update reaches the admin web as an error only with admin-backend 261005-ca13 (the backend's refusal answers 400
  there; before, admin-backend answered 200).

### Security
- **Build tooling: react-scripts and its webpack/Jest/Babel tree removed** from `package-lock.json`, and with it the
  Dependabot alerts for body-parser, node-forge, nth-check, postcss, serialize-javascript, svgo,
  webpack-dev-middleware, webpack-dev-server and others from that tree (build and dev-server tooling; none of it was
  part of the shipped bundle). `xlsx` has its own entry below. The test-only `form-data` override follows
  eegfaktura-web: `^3.0.4` → `^4.0.4` (4.0.6).
- **`public/auth-config.js` and `public/config/keycloak.json` removed** (eegfaktura-dev tracking admin 1) — security relevant, details not published.
- **SheetJS (`xlsx`) 0.18.5 → 0.20.3 from the SheetJS CDN** (Dependabot alerts GHSA-4r6h-8v6p-xvw6, fixed in 0.19.3,
  and GHSA-5pgg-2g8v-p4x9, fixed in 0.20.2). SheetJS no longer publishes to npm (latest there is 0.18.5), so the
  package now comes from `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, pinned in `package-lock.json` by URL and
  sha512 integrity. Dependabot does not track this source: updates are made by hand (see README → Dependencies).
  The new workflow `sheetjs-check.yml` reports a failed check on a pull request whose `package.json` or lockfile no
  longer pin URL and integrity (a signal, master has no required checks), and fails its weekly run when SheetJS has a
  newer release. OSV-Scanner keeps reporting xlsx 0.20.3 with
  both GHSA IDs (the advisories have no fixed version because the fix is not on npm); Trivy does not. Open:
  CVE-2026-38358 and CVE-2026-38359 (eegfaktura-dev tracking WEB-261030-mm1).
- **CI: the release workflow pins its actions by commit SHA** (eegfaktura-dev tracking W-261028-mm6). `rolling-release.yml`
  builds and pushes the shipped image, but used floating tags (`@v4`, `@v3`, …); a moved tag ran in the job that holds
  the push credentials. Now every action is pinned to a commit, the same SHAs `pr-checks.yml` and `security-scan.yml` already
  use where the action is the same, otherwise the commit the floating tag pointed to on 2026-10-28.

## [1.2.2] – 2026-10-28

### Security
- Runtime image `caddy:2.8.4` → `caddy:2.11.7` (release 2026-10-03, Docker image tag 2026-10-05). 2.8.4 sat on
  Alpine 3.20 (end of support) and Go 1.22; the prod image scan of 2026-10-28 counted 7 CRITICAL / 89 HIGH,
  the new image 0 CRITICAL / 10 HIGH (Trivy 0.75.0). Caddyfile unchanged; responses (`/`, SPA routes, assets,
  `/config/keycloak-config.json`) are identical apart from the ETag format. New in Caddy 2.11.6: request headers
  are limited to 16 KiB (larger → `431`).

### Fixed
- **CI: the Snyk Code scan fails visibly when it cannot run.** An invalid `SNYK_TOKEN` ended the weekly and
  push scan green without any result (`continue-on-error`); now only „issues found“ keeps the run green (the
  issues go to Code Scanning), an authentication or tool error fails it. The Snyk CLI is pinned to 1.1308.1
  instead of the latest version.

## [1.2.1] – 2026-10-25

### Security
- `react-router-dom` 6.30.4 → 6.30.6 (with `react-router` 6.30.6, `@remix-run/router` 1.23.4): fixes the open redirect
  leading to XSS (GHSA-jjmj-jmhj-qwj2 / CVE-2026-53668, Dependabot #135). Patch release within the semver range,
  published 2026-08-18.
- Vulnerable dependencies updated within their semver ranges (platform#178): the Trivy scan goes from
  46 findings (2 CRITICAL, 44 HIGH) to 12 HIGH, none CRITICAL. `lodash` 4.18.1 (direct dependency, but not
  imported anywhere in `src`, so not in the bundle); the rest comes from the `react-scripts` build, test and
  dev-server toolchain: `proxy-addr`
  2.0.8, `shell-quote` 1.12.0 (`overrides` floor raised to ≥1.11.0), `source-map-js` 1.2.2, `rollup` 2.80.0,
  `@babel/plugin-transform-modules-systemjs` 7.29.8 (with `@babel/traverse` 7.29.10), `minimatch` 3.1.5 / 5.1.9, `http-proxy-middleware`
  2.0.10, `launch-editor` 2.14.2, `cross-spawn` 7.0.6, `picomatch` 2.3.2, `node-forge` 1.4.0,
  `webpack-dev-middleware` 5.3.4, `flatted` 3.4.4, `braces` 3.0.3, `compression` 1.8.2, `semver` 6.3.1,
  `svgo` 2.8.4 and `postcss` 8.5.31. Left open because only a major version fixes them: `svgo` 1.x /
  `nth-check` 1.x, `postcss` 7.x, `serialize-javascript` 4.x/6.x, `webpack-dev-middleware` CVE-2026-76844;
  without any fix: `braces` CVE-2026-93687, `node-forge` CVE-2026-85393. Also open: `xlsx` 0.18.5, the only
  vulnerable package shipped in the bundle (it reads the uploaded Excel files in `ExcelUploader`); its fixed
  versions are only on the SheetJS CDN, not on npm, the decision is pending.

### CI
- `rolling-release.yml`: no image build on a draft pull request — it runs when the pull request is marked ready for review (`ready_for_review`) and on every later push to it; `pr-checks.yml` still checks drafts. Pushes, tags and the deploy dispatch are unchanged.

## [1.2.0] – 2026-10-21

### Added
- **Several logins per community** (platform#166, needs admin-backend with `accounts`). The EEG registration has a
  list „Logins“ under the operator: from the Excel member list it is filled with the main account („Hauptaccount“, or
  the contact if that is empty) and the further accounts 1–3 that have an e-mail; it can be edited, and rows can be
  added or removed. Exactly these get a login with the same rights and a Keycloak mail to set their password; an
  e-mail with an existing, confirmed account only gets the community added. Empty list (also a member list without
  account columns): the operator gets the login, as before. After the registration the message names the result per
  login; a message with a failed login stays until it is closed.
- New page **Registration → EEG Accounts**: choose a community, see its logins (name, e-mail, username, state
  „aktiv“ / „Passwort noch nicht gesetzt“ / „deaktiviert“) and add one (first name, last name, e-mail). Removing a
  login stays in Keycloak.
- CI: `pr-checks.yml` on every pull request: Jest (unit), Jest with coverage and the
  production build (full), and a type check.
- CI: `security-scan.yml` on every pull request, on pushes to the default branch and weekly:
  leaked secrets in the new commits (Gitleaks, Trivy), vulnerable dependencies (Trivy,
  OSV-Scanner) and misconfigurations (Trivy). For now the dependency and misconfiguration
  findings are only reported (`SCAN_FAIL_ON: none`) and do not block; leaked secrets fail.
- CI: every run keeps its scan and test results as artifacts for 30 days (`scan-*`,
  `test-results-<job>`, `known-errors-<job>`) for a CI report collector; the secret scan keeps
  outcomes and counts only.

### Fixed
- **EEG registration from the Excel member list takes the email address** (support report 19.10.2026). The import
  looked for the column „E-Mail“, the list has „EMail“; the admin login of the new EEG (and with it the EEG's email)
  stayed empty. Column headers are now compared without case, spaces, line breaks and hyphens. The same mismatch hid
  the column „Lokal/Regional BEG/GEA“ (line break LF in the file, CRLF in the code): every EEG was created as
  „Local“, now GEA and regional are taken over. Every field is taken as trimmed text: empty cells no longer become „undefined“ or
  break the import or the submit, a trailing space in the region no longer turns GEA into „Local“.
- **CI fails on real build errors** (platform#178). `TSC_COMPILE_ON_ERROR` is gone from `pr-checks.yml` and
  `rolling-release.yml`: with it the build ended with exit 0 on every error, and an image without the app could have
  been pushed. Both workflows now check that `build/index.html` exists. The three type errors (MUI dialog
  `PaperProps` with `component: 'form'`) and the ESLint warnings of the build are fixed, without changing behaviour.
  The CRA sample test `src/App.test.tsx` is replaced by a smoke test (sign-in redirect, page without the role
  `superuser`, portal with sidebar); the job „Known errors“ is removed and „Type check“ blocks. The release build uses
  `npm ci` and Node 20.18.0 like `pr-checks.yml`. The act() warnings in the Ponton test are gone.

## [1.1.4] – 2026-10-17

### Fixed
- The Ponton registration page no longer reports success when the registration failed.
  admin-backend answers `POST /eeg/ponton` with HTTP 200 and puts the real outcome as
  `status`/`message` in the body; the UI now treats a body status outside 200–299 as an error
  and shows the backend's message, with the hint that the registration at Ponton may already
  have happened. The page also displays its success/error message at all (it was set but never
  rendered), keeps the form filled after an error and disables "Finish" while the request
  runs. Requires eegfaktura-admin-backend#25: older admin-backend
  versions report status 500 even on success, so this must not be released before it.

### Removed
- The unused service function `getEegUser` (`GET /eeg/users`, no caller in the UI) and its
  `EegUsers` model; eegfaktura-admin-backend#25 removes the endpoint.
- The Ponton communication type "E-Mail" (`MAIL`) and its SMTP fields in the EEG registration
  and the Ponton registration form. The mail transport is no longer used and
  eegfaktura-admin-backend#25 rejects it with 400. "Kep Server" and (in the EEG registration)
  "ignorieren / bereits konfiguriert" stay; the model still accepts `MAIL`.

## [1.1.3] – 2026-10-04

### Security
- The image no longer runs as root. Caddy listens above port 1024 per `caddy.conf`, so the
  privileges were never needed. A dedicated `app` user (UID/GID 1000) owns Caddy's XDG
  directories `/data` and `/config`; without that it fails on startup while writing its own
  state. The served files under `/var/www` stay root-owned, Caddy only reads them.
- The base image is pinned to `caddy:2.8.4` instead of `caddy:latest`. A floating tag meant
  every build could pull an arbitrary new Caddy version without anyone noticing. Same version
  as eegfaktura-web.

### Added
- CI builds `env/**` branches and deploys the resulting image into the matching feature
  environment (ADR-0008): a push to `env/<name>` pins this service in namespace `env-<name>`
  to that branch's `sha-…` image. Previously only the default branch, tags and `preview/**`
  produced an image at all. The environment itself is still provisioned manually.

## [1.1.2] – 2026-09-09

### Security
- The portal now shows a single, explicit "no access" page to accounts without the `superuser`
  realm role, instead of a fully navigable UI that fails with 403 on every action. The role is
  read from the access token, which already carries `realm_access.roles` — no Keycloak change
  needed.

  To be explicit about what this is: **a display decision, not a security control.** The
  boundary is enforced server-side (admin-backend requires the role on all routes since 1.0.3,
  energystore additionally on the raw-data delete). The token is decoded here, not verified —
  verifying a signature in the browser would secure nothing the server does not decide anyway.
  The point is that someone without the role learns why, in one place, instead of hitting a
  bare 403 on each attempt.

  The page also states that a freshly assigned role needs a new sign-in, since roles are frozen
  into the token when it is issued — the question that follows immediately otherwise.

### Changed
- The raw-data delete tool now explains why a request was rejected instead of showing
  "Anfrage fehlgeschlagen (403)". A 403 here almost always means the account lacks the
  `superuser` realm role, and nothing said so — it cost a round of support questions before
  anyone looked at the server logs. The page now names the requirement up front in the warning
  box, and the error text spells out the fix, including that a freshly assigned role only takes
  effect after signing out and back in (roles are frozen into the token when it is issued).

  Both response shapes are handled: energystore's delete handler answers with
  `{"error": "..."}`, while its auth middleware writes a bare status with no body at all. The
  server detail is appended when present, but each message stands on its own without it.
  401, 400, 404 and 5xx get their own wording for the same reason.

## [1.1.1] – 2026-09-07

### Changed
- Dependency maintenance only: `@remix-run/router`/`react-router-dom`, `brace-expansion`,
  `body-parser`/`express`, `immutable` and `websocket-driver` updated, plus Dependabot now
  watching the `docker` ecosystem. No functional changes to the admin portal.

## [1.1.0] – 2026-07-11

### Added
- Ops page "Energiedaten löschen" (`/rawdata-delete`): delete the raw energy data of a single
  metering point within a time range (energystore v1). Two-step flow — dry-run preview shows the
  affected timesteps + summed kWh, then a double-confirm (retype the metering point) executes the
  irreversible zeroing. Calls **energystore directly** (`POST ${REACT_APP_ENERGY_SERVER_URL}/eeg/v2/
  {ecId}/rawdata/delete`, same-origin via the admin host's `/energystore` route) with the operator
  bearer + `tenant` header — no backend-to-backend hop; energystore enforces the `superuser` role on
  the endpoint. The community field is labelled **Gemeinschafts-ID** (the long `AT…` community id from
  the EEG properties, not the short EC-Nummer) with a helper text. Requires each environment's admin
  ingress to expose `/energystore` → energystore (dev done; prod via gitops).

### Changed
- CI: Preview-Deployments (ADR-0007) — Push auf `preview/**` baut+deployt on-demand in die Dev-Zone (sha-pinned, kein `:latest`), Auto-Reset bei Branch-Delete.

## [1.0.1] – 2026-06-30

### Security
- Pinned vulnerable transitive dependencies via npm `overrides` to clear the
  critical Dependabot alerts: `@babel/traverse` ≥7.23.2, `form-data` ≥3.0.4,
  `shell-quote` ≥1.8.4 (all from the `react-scripts` build/test toolchain) and
  `crypto-js` ≥4.2.0 (via `oidc-client-ts`). No runtime behaviour change.

### Fixed
- Portal manager: the metering point "Aktiv"/"Inaktiv" dates can now be edited
  reliably. The native `type="date"` inputs followed the browser locale for the
  segment order ("month is weird") and frequently dropped the entered value;
  replaced them with a localized MUI DatePicker (`DD.MM.YYYY`) in both the
  process-state dialog and the date-cell editors. (#14)

### Changed
- Added `@mui/x-date-pickers` and a root `LocalizationProvider` (moment adapter,
  `de` locale) so date entry is consistent across the admin web. (#14)

## [1.0.0] – 2026-06-28

First production release built entirely from public source.

### Fixed
- Configuration: `keycloak-config.json` is baked into the image as an env template
  instead of an empty `{}`. (#7)
- Registration: clears the grid-operator name validation error on ID selection. (#5)

### Changed
- Restored source files from source maps so the admin frontend builds from source. (#1)
- CI: push to the registry's development tier with an auto-rollout bridge
  (dispatch-deploy). (#3, #4)
- Added AGPL-3.0 license; README with service overview and tech stack. (#2, #6)
