import React, {FC, useCallback, useState} from "react";
import {
  Alert, Box, Button, Checkbox, Divider, FormControlLabel, LinearProgress, Stack, Table, TableBody, TableCell, TableHead,
  TableRow, Typography,
} from "@mui/material";
import {Api} from "../../../services/eeg.service";
import {bankApplyItems, BankApplyResult, BankPlan, BankRow, BulkChangeService, BulkCommunity} from "../../../services/bulkchange.service";
import CommunityStep from "../bulkchange/CommunityStep";
import {ErrorView} from "../bulkchange/texts";
import {downloadCsv} from "../bulkchange/csv";
import {todayIso} from "../bulkchange/rule";
import {num} from "../bulkchange/PreviewTable";
import {
  communityText, describeBankError, DIRECT_DEBIT_TEXT, followUpCsv, followUpFileName, ibanText, members, PLATFORM_RC,
  platformOf, resultText,
} from "./bankdata";

// "Bankdaten übernehmen" (konzept-bankdaten-plattform-gemeinschaft.md): IBAN, owner and bank name from the settings
// of every community to its member in the platform community (VFEEG, RC000000). Preview first; only the rows
// "wird übernommen" are applied, after "Vorschau geprüft", and only into the platform community. No undo, as in the
// bulk change; a change of community drops the preview.

const COLORS: Record<string, string> = {
  CHANGED: "success.main", UNCHANGED_TARGET: "text.secondary", NO_ACCOUNT: "warning.main", NOT_MATCHABLE: "error.main",
};

const PlanRow: FC<{ row: BankRow }> = ({row}) => (
  <TableRow>
    <TableCell>
      {row.name} ({row.participantNumber || "ohne Nr."})
      {row.community && <Typography variant="caption" component="div" color="text.secondary">
        {communityText(row.community)}</Typography>}
      {row.hints.includes("DIRECT_DEBIT") && <Typography variant="caption" component="div" color="warning.main">
        ⚠ {DIRECT_DEBIT_TEXT}</Typography>}
    </TableCell>
    <TableCell>{row.meterName || "(kein Name)"}</TableCell>
    <TableCell sx={{whiteSpace: "nowrap"}}>{ibanText(row)}</TableCell>
    <TableCell sx={{color: COLORS[row.class]}}>{resultText(row)}</TableCell>
  </TableRow>
);

const BankDataPage: FC<{ service?: BulkChangeService }> = ({service = Api.bulkChangeService}) => {
  const [community, setCommunity] = useState<BulkCommunity | null>(null);
  // the platform community of the list (undefined: list not loaded yet, null: not in the list)
  const [platform, setPlatform] = useState<BulkCommunity | null | undefined>(undefined);
  const [preview, setPreview] = useState<{ community: BulkCommunity, data: BankPlan } | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState<"preview" | "apply" | null>(null);
  const [error, setError] = useState<{ view: ErrorView, op: "preview" | "apply" } | null>(null);
  const [result, setResult] = useState<BankApplyResult | null>(null);
  const [showSame, setShowSame] = useState(false);

  const pickPlatform = useCallback((list: BulkCommunity[]) => {
    const p = platformOf(list);
    setPlatform(p ?? null);
    return p;
  }, []);
  const isPlatform = (c: BulkCommunity | null) => !!c && !!platform && c.tenant === platform.tenant;

  // a new preview, another community or an apply start from a folded list without confirmation
  const resetView = () => {
    setChecked(false);
    setShowSame(false);
  };

  const runPreview = async () => {
    if (!community) return;
    setBusy("preview");
    setError(null);
    setResult(null);
    resetView();
    try {
      setPreview({community, data: await service.bankDataPreview(community.tenant)});
    } catch (e) {
      setPreview(null);
      setError({view: describeBankError(e, "preview"), op: "preview"});
    } finally {
      setBusy(null);
    }
  };

  const runApply = async () => {
    if (!preview || !isPlatform(preview.community)) return;
    setBusy("apply");
    setError(null);
    try {
      setResult(await service.bankDataApply(preview.community.tenant, bankApplyItems(preview.data)));
      setPreview(null);
      resetView();
    } catch (e) {
      const view = describeBankError(e, "apply");
      setError({view, op: "apply"});
      if (view.reloadPreview) {
        // the preview no longer describes the data: it must not be applied again
        setPreview(null);
        resetView();
      }
    } finally {
      setBusy(null);
    }
  };

  const counts = preview?.data.counts;
  const rows = preview?.data.rows.filter(r => showSame || r.class !== "UNCHANGED_TARGET") ?? [];
  const followUps = preview?.data.rows.filter(r => r.class === "NO_ACCOUNT" || r.class === "NOT_MATCHABLE").length ?? 0;
  const applyAllowed = preview !== null && isPlatform(preview.community);
  const notPlatform = community !== null && platform !== undefined && !isPlatform(community);
  const reload = error?.view.reloadPreview && (
    <Button color="inherit" size="small" onClick={runPreview} disabled={busy !== null}>Vorschau neu berechnen</Button>
  );

  return (
    <Box sx={{p: 3, maxWidth: 1400}}>
      <Typography variant="h5" component="h1">Bankdaten der Gemeinschaften übernehmen</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Kontonummer, Kontoinhaber und Bank aus den Einstellungen jeder Gemeinschaft → zu ihrem Mitglied in der
        Plattform-Gemeinschaft
      </Typography>

      <Stack spacing={3} sx={{mt: 2}}>
        <section>
          <Typography variant="h6" component="h2" gutterBottom>Plattform-Gemeinschaft</Typography>
          <CommunityStep service={service} value={community} disabled={busy !== null} preselect={pickPlatform}
                         describe={e => describeBankError(e, "communities").text}
                         onChange={c => {
                           setCommunity(c);
                           setPreview(null);
                           setError(null);
                           setResult(null);
                           resetView();
                         }}/>
          {notPlatform && (
            <Alert severity="warning" sx={{mt: 2}}>
              {platform
                ? `Das ist nicht die Plattform-Gemeinschaft (${communityText(platform)}).`
                : `Die Plattform-Gemeinschaft ${PLATFORM_RC} ist nicht in der Liste.`}
              {" "}Die Vorschau geht, übernommen wird nur in die Plattform-Gemeinschaft.
            </Alert>
          )}
          <Button variant="contained" sx={{mt: 2}} onClick={runPreview} disabled={!community || busy !== null}>
            Vorschau
          </Button>
          {busy === "preview" && <LinearProgress aria-label="Vorschau wird berechnet" sx={{mt: 1}}/>}
        </section>

        {error && !(error.op === "apply" && preview) && <Alert severity="error" action={reload}>{error.view.text}</Alert>}

        {result && (
          <Alert severity={result.skipped.length ? "warning" : "success"} action={result.skipped.length > 0 && (
            <Button color="inherit" size="small" onClick={runPreview} disabled={busy !== null}>Neue Vorschau</Button>
          )}>
            <strong>{members(result.changed)} geändert</strong>
            {result.skipped.length > 0 && `, ${num(result.skipped.length)} seit der Vorschau geändert – neue Vorschau`}.
          </Alert>
        )}

        {preview && counts && (
          <section>
            <Divider sx={{mb: 2}}/>
            <Typography variant="h6" component="h2" gutterBottom>Vorschau: {members(preview.data.rows.length)}</Typography>
            <Stack direction="row" spacing={3} flexWrap="wrap" sx={{mb: 1}}>
              <Typography color={COLORS.CHANGED}>● {num(counts.changed)} {counts.changed === 1 ? "wird" : "werden"} geändert</Typography>
              <Typography color={COLORS.UNCHANGED_TARGET}>● {num(counts.unchanged)} schon gleich</Typography>
              <Typography color={COLORS.NO_ACCOUNT}>● {num(counts.noAccount)} Gemeinschaft ohne Konto</Typography>
              <Typography color={COLORS.NOT_MATCHABLE}>● {num(counts.notMatchable)} nicht zuordenbar</Typography>
            </Stack>
            <Table size="small" aria-label="Vorschau">
              <TableHead>
                <TableRow>
                  <TableCell>Mitglied</TableCell>
                  <TableCell>Zählpunkt-Name</TableCell>
                  <TableCell>Kontonummer bisher → neu</TableCell>
                  <TableCell>Ergebnis</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map(r => <PlanRow key={r.participantId} row={r}/>)}
              </TableBody>
            </Table>
            {counts.unchanged > 0 && (
              <Button size="small" sx={{mt: 1}} onClick={() => setShowSame(s => !s)}>
                {showSame ? `${members(counts.unchanged)} „schon gleich“ ausblenden`
                  : `… ${members(counts.unchanged)} „schon gleich“ anzeigen`}
              </Button>
            )}

            <Alert severity="warning" sx={{mt: 2}}>
              Übernommen werden nur die Zeilen „wird übernommen“. Einzugsart, Mandatsreferenz und Mandatsdatum bleiben
              unverändert. Schon erstellte Rechnungen und Lastschrift-Dateien ändern sich nicht. Rückgängig machen geht
              nicht.
            </Alert>
            <Stack direction={{xs: "column", md: "row"}} spacing={2} alignItems={{md: "center"}} sx={{mt: 2}}>
              <Button variant="outlined" disabled={followUps === 0}
                      onClick={() => downloadCsv(followUpFileName(preview.community.tenant, todayIso()), followUpCsv(preview.data.rows))}>
                Liste (CSV)
              </Button>
              <Box sx={{flexGrow: 1}}/>
              <FormControlLabel label={`Vorschau für ${preview.community.name} (${preview.community.tenant}) geprüft`}
                                control={<Checkbox checked={checked} disabled={busy !== null || !applyAllowed}
                                                   onChange={e => setChecked(e.target.checked)}/>}/>
              <Button variant="contained" color="success" onClick={runApply}
                      disabled={!applyAllowed || !checked || counts.changed === 0 || busy !== null}>
                {num(counts.changed)} übernehmen
              </Button>
            </Stack>
            {busy === "apply" && <LinearProgress aria-label="Bankdaten werden übernommen" sx={{mt: 1}}/>}
            {error?.op === "apply" && <Alert severity="error" sx={{mt: 2}} action={reload}>{error.view.text}</Alert>}
          </section>
        )}
      </Stack>
    </Box>
  );
};

export default BankDataPage;
