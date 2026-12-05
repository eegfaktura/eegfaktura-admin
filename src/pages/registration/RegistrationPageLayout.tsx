import React, {useEffect, useState} from "react";
import {Outlet} from "react-router";
import {Alert} from "@mui/material";
import {Api} from "../../services/eeg.service";
import {setOperators} from "../../redux/features/eegStateSlice";
import {useDispatch} from "react-redux";
import RegistrationProvider from "../../hooks/RegistrationContext";

const RegistrationPageLayout = () => {

  const dispatch = useDispatch()
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    Api.eegService.getOperators()
      .then(operators => dispatch(setOperators(operators)))
      .catch(() => setLoadFailed(true))
  }, [dispatch]);

  return (
    <RegistrationProvider>
      {loadFailed && <Alert severity="error" sx={{m: 1}}>Netzbetreiber konnten nicht geladen werden, die Auswahl ist leer.</Alert>}
      <Outlet />
    </RegistrationProvider>
  );
};

export default RegistrationPageLayout;