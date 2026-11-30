import React, {FC, useEffect, useState} from "react";
import {Alert, Autocomplete, Button, CircularProgress, Stack, TextField} from "@mui/material";
import {BulkChangeService, BulkCommunity} from "../../../services/bulkchange.service";
import {describeError} from "./texts";

// Step 1: one community. Name, tenant and RC number are shown separately: a GEA tenant (GCxxxxxx-00n) differs
// from its RC number, and the run is chosen by the tenant.
const CommunityStep: FC<{
  service: BulkChangeService,
  value: BulkCommunity | null,
  disabled: boolean,
  onChange: (c: BulkCommunity | null) => void,
  // a page may preselect one community of the list once it is there (Bankdaten übernehmen: the platform community)
  preselect?: (list: BulkCommunity[]) => BulkCommunity | undefined,
  // the text of a failed load in the words of the page (default: the bulk change's)
  describe?: (e: unknown) => string,
}> = ({service, value, disabled, onChange, preselect, describe = e => describeError(e, "communities").text}) => {
  const [list, setList] = useState<BulkCommunity[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // "Neu laden" counts up; an answer that arrives after a newer load or after unmount is dropped
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setError(null);
    setList(null);
    service.communities()
      .then(l => current && setList([...l].sort((a, b) => a.name.localeCompare(b.name, "de"))))
      .catch(e => current && setError(describe(e)));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- describe only words the error; a new one must not reload
  }, [service, attempt]);

  const [preselected, setPreselected] = useState(false);
  useEffect(() => {
    if (!list || preselected || !preselect) return;
    setPreselected(true);
    const c = preselect(list);
    if (c && value === null) onChange(c);
  }, [list, preselected, preselect, value, onChange]);

  const load = () => setAttempt(a => a + 1);

  if (error) {
    return (
      <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>Neu laden</Button>}>
        Gemeinschaften konnten nicht geladen werden: {error}
      </Alert>
    );
  }
  if (list === null) {
    return <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20}/><span>Gemeinschaften werden geladen …</span></Stack>;
  }
  if (list.length === 0) {
    return <Alert severity="info">Keine Gemeinschaften gefunden.</Alert>;
  }
  return (
    <Autocomplete
      options={list}
      value={value}
      disabled={disabled}
      onChange={(_, c) => onChange(c)}
      isOptionEqualToValue={(a, b) => a.tenant === b.tenant}
      getOptionLabel={c => `${c.name} · Tenant ${c.tenant} · ${c.rcNumber}`}
      renderInput={params => <TextField {...params} label="Gemeinschaft (Name, Tenant oder RC-Nummer)"/>}
    />
  );
};

export default CommunityStep;
