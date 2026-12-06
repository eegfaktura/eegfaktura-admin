import {FC, ReactNode, SyntheticEvent} from "react";
import {Alert, AlertColor, Snackbar, SnackbarCloseReason} from "@mui/material";

// The message at the bottom of a registration page; sticky: stays until it is closed.
export const StatusSnackbar: FC<{open: boolean, onClose: () => void, severity?: AlertColor, sticky?: boolean, children?: ReactNode}> =
  ({open, onClose, severity, sticky, children}) => {
    const handleClose = (event?: SyntheticEvent | Event, reason?: SnackbarCloseReason) => {
      if (reason === 'clickaway') {
        return;
      }
      onClose();
    };

    return (
      <Snackbar autoHideDuration={sticky ? null : 10000} open={open} onClose={handleClose}>
        <Alert
          onClose={handleClose}
          severity={severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {children}
        </Alert>
      </Snackbar>
    )
  }
