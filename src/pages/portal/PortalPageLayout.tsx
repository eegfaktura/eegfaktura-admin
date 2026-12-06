import {useEffect, useMemo, useState} from "react";
import {Alert, Box, Card, CardActionArea, CardContent, CircularProgress, Grid} from "@mui/material";
import {Api} from "../../services/eeg.service";
import EegMemberDetailsComponent from "../../components/portal/EegMemberDetails.component";
import {useDispatch, useSelector} from "react-redux";
import {allEegs, selectedEeg, setEegAll, setSelectedEeg} from "../../redux/features/eegStateSlice"
import {ParticipantProvider} from "../../components/portal/context/participant.context";

import "./PortalPage.layout.scss"
import classNames from "classnames";
import {SearchInputComponent} from "../../components/portal/components/SearchInput.component";

const PortalPageLayout = () => {

  const dispatch = useDispatch()

  const members = useSelector(allEegs)
  const eegSelected = useSelector(selectedEeg)
  const [filterString, setFilterString] = useState<string | undefined>()
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "failed">("loading")

  useEffect(() => {
    Api.eegService.getEeg()
      .then(eegs => {
        dispatch(setEegAll(eegs))
        setLoadState("loaded")
      })
      .catch(() => setLoadState("failed"))
  }, [dispatch]);

  const filteredMembers = useMemo(() => {
    const filter = filterString?.toLowerCase()
    const shown = filter ? members.filter(m => m.tenant.toLowerCase().includes(filter) || m.name.toLowerCase().includes(filter)) : members
    return [...shown].sort((a, b) => a.tenant > b.tenant ? 1 : -1)
  }, [filterString, members])

  // a list loaded before stays visible while it is loaded again
  if (members.length === 0) {
    switch (loadState) {
      case "loading":
        return <Box sx={{display: "flex", justifyContent: "center", p: 3}}><CircularProgress aria-label="Gemeinschaften werden geladen"/></Box>
      case "failed":
        return <Box sx={{p: 3}}><Alert severity="error">Gemeinschaften konnten nicht geladen werden.</Alert></Box>
      default:
        return <Box sx={{p: 3}}><Alert severity="info">Keine Gemeinschaften</Alert></Box>
    }
  }

  return (
    <Box height="100%" flex={1}>
      <Grid container height="100%" flexDirection={"row"}>
        <Grid item xs={3} height="100%">
          <Box display="flex" flexDirection="column" height="100%" sx={{p: 2}}>
            <SearchInputComponent setSearchItem={setFilterString} label="Gemeinschaften suchen" />
            <div style={{padding: "5px", fontWeight: "bold"}}>Gemeinschaften</div>
            {loadState === "failed" && (
              <Alert severity="error" sx={{mb: 1}}>Neu laden fehlgeschlagen, die Liste ist nicht aktuell.</Alert>
            )}
            <div style={{overflow: "auto", flex: "1"}}>
              <Box style={{display: "flex", flexDirection: "column", rowGap: "10px", width: "100%", padding: "12px"}}
                   overflow="auto">
                {filteredMembers.map((m, i) => {
                  const selected = m.tenant === eegSelected?.tenant
                  return (
                    <Card variant="outlined" key={i}>
                      <CardActionArea onClick={() => dispatch(setSelectedEeg(m))}
                                      aria-current={selected ? "true" : undefined}>
                        <CardContent sx={{pb: 1, '&:last-child': { pb: 1 }}} className={classNames("eeg-card", {selected})}>
                          <div className={classNames("eeg-card-content", {selected})}>
                            <div style={{display: "flex", flexDirection: "row", justifyContent: "space-between", width: "100%"}}>
                              <div>{m.tenant}</div>
                            </div>
                            <div style={{fontSize: "12px"}}>{m.name}</div>
                          </div>
                        </CardContent>
                      </CardActionArea>
                    </Card>
                  )
                })}
              </Box>
            </div>
          </Box>
        </Grid>
        <Grid item xs={9} width="100%" height="100%" overflow="auto">
          <ParticipantProvider>
            <EegMemberDetailsComponent />
          </ParticipantProvider>
        </Grid>
      </Grid>
    </Box>
  );
};

export default PortalPageLayout;