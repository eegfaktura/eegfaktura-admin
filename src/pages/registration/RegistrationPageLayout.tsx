import React, {useEffect, useState} from "react";
import {Outlet, useMatch} from "react-router";
import {Alert} from "@mui/material";
import {Api} from "../../services/eeg.service";
import {setOperators} from "../../redux/features/eegStateSlice";
import {useDispatch} from "react-redux";
import RegistrationProvider from "../../hooks/RegistrationContext";

const RegistrationPageLayout = () => {

  const dispatch = useDispatch()
  const [loadFailed, setLoadFailed] = useState(false)
  // the accounts page has no operator selection
  const onAccountsPage = useMatch("/registration/accounts") !== null

  useEffect(() => {
    Api.eegService.getOperators()
      .then(operators => dispatch(setOperators(operators)))
      .catch(() => setLoadFailed(true))
  }, [dispatch]);

  return (
    <RegistrationProvider>
      {loadFailed && !onAccountsPage && <Alert severity="error" sx={{m: 1}}>Netzbetreiber konnten nicht geladen werden.</Alert>}
      <Outlet />
    </RegistrationProvider>
  );
};

export default RegistrationPageLayout;