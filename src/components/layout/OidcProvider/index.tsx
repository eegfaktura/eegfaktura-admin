import {FC, PropsWithChildren} from "react";
import {AuthProvider} from "react-oidc-context";
import {OidcHandler} from "./OidcHandler";
import {UserManager} from "oidc-client-ts";

// Remove code and state from the URL after the sign-in. The user manager (AuthService) brings the other settings.
const onSigninCallback = (): void => {
  window.history.replaceState({}, document.title, window.location.pathname);
}

export const OidcProvider: FC<PropsWithChildren & {_userManager: UserManager}> = ({ children, _userManager}) => (
  <AuthProvider userManager={_userManager} onSigninCallback={onSigninCallback}>
    <OidcHandler>{children}</OidcHandler>
  </AuthProvider>
);
