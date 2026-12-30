import React, {FC, useState} from "react";
import {Box, Tab, Tabs, Typography} from "@mui/material";
import EegAccounts from "../../components/accounts/EegAccounts.component";
import AccountSearch from "../../components/accounts/AccountSearch.component";

// The accounts of the communities' administrators, by community or searched over all (platform#326)
const RegistrationAccountsPage: FC = () => {
  const [tab, setTab] = useState<"eeg" | "search">("eeg")

  return (
    <Box className={"flex-col-mgap"} sx={{p: 3}}>
      <Typography variant="h5" component="h1">EEG Accounts</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)}>
        <Tab value="eeg" label="Nach EEG"/>
        <Tab value="search" label="Account suchen"/>
      </Tabs>
      {tab === "eeg" ? <EegAccounts/> : <AccountSearch/>}
    </Box>
  )
}

export default RegistrationAccountsPage
