import {FC, PropsWithChildren, useEffect, useState} from "react";
import {hasAuthParams, useAuth} from "react-oidc-context";
import {Alert, CircularProgress} from "@mui/material";

export const OidcHandler: FC<PropsWithChildren> = ({ children }) => {
  const auth = useAuth();
  const [hasTriedSignin, setHasTriedSignin] = useState(false);

  useEffect(() => {
    (async () => {
      if (
        !hasAuthParams() &&
        !auth.isAuthenticated &&
        !auth.activeNavigator &&
        !hasTriedSignin
      ) {
        await auth.signinRedirect();
        setHasTriedSignin(true);
      }
    })()
  }, [auth, hasTriedSignin]);

  if (auth.error) {
    return (
      <div className="full-screen-center">
        <Alert>
          {auth.error.name}: {auth.error.message}
        </Alert>
      </div>
    );
  }

  if (auth.isLoading || !auth.isAuthenticated) {
    return (
      <div className="full-screen-center">
        <CircularProgress />
      </div>
    );
  }

  return <>{children}</>;
};