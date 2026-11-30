# Bulk change — contract fixtures (copies)

Copies of `api/testdata/bulkchange/*.json` of **eegfaktura-backend**, branch `feat/bulk-change-from-file`
(value from file, konzept Teil 2), **source commit `de5cb28d447d1db15c9cca995a55333f8f5dc776`**; the files of
the first release (eegfaktura/eegfaktura-backend#165) are unchanged there.
The files are unchanged; backend's `api/bulkChangeContract_test.go` checks the same files against its handlers,
`src/services/bulkchange.contract.test.ts` checks the admin side against these copies.

A change in backend is a contract change: copy the files again, update the commit above and the CHANGELOG.

| File | Route |
|---|---|
| `communities.response.json` | `GET /api/bulkchange/communities` |
| `tariffs.response.json` | `GET /api/bulkchange/tariffs` (header `tenant`) |
| `preview.request.json`, `preview.response.json` | `POST /api/bulkchange/preview` (header `tenant`) |
| `preview.empty.response.json` | the same, a rule without hits (`rows` an empty list) |
| `apply.request.json`, `apply.response.json` | `POST /api/bulkchange/apply` (header `tenant`) |
| `preview.file.request.json`, `preview.file.response.json` | `POST /api/bulkchange/preview`, action `FROM_FILE` |
| `apply.file.request.json`, `apply.file.response.json` | `POST /api/bulkchange/apply`, action `FROM_FILE` |
| `error.response.json` | error body of all routes (here 409, code 6104) |
| `bankdata.preview.response.json` | `POST /api/bulkchange/bankdata/preview` (header `tenant`, no body) |
| `bankdata.apply.request.json`, `bankdata.apply.response.json` | `POST /api/bulkchange/bankdata/apply` (header `tenant`) |

The `bankdata.*` files („Bankdaten übernehmen“) come from eegfaktura-backend, branch
`feat/bankdaten-plattform-gemeinschaft`, **source commit `7ff6181ae592fb3bc8b5b17cc75a5c928893f38f`**; backend's
`api/bankDataController_test.go` checks them against its handlers, `src/services/bankdata.contract.test.ts` the admin
side.
