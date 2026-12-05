import React from 'react';
import {render, screen} from '@testing-library/react';
import {Provider} from "react-redux";
import {makeStore} from "./redux/store";
import App from './App';
import {stubEegService} from "./testUtils";

// Smoke test of the app shell: sign-in redirect, the page for accounts without the role
// `superuser`, and the portal layout with the sidebar. Keycloak (react-oidc-context) is mocked.
const mockAuth: Record<string, any> = {};
vi.mock("react-oidc-context", () => ({
  useAuth: () => mockAuth,
  hasAuthParams: () => false,
}));

// Unsigned token with the given realm roles; App only decodes it.
const token = (roles: string[]) =>
  `x.${btoa(JSON.stringify({realm_access: {roles}})).replace(/=+$/, "")}.x`;

const setAuth = (isAuthenticated: boolean, roles: string[] = []) => {
  Object.assign(mockAuth, {
    isAuthenticated,
    isLoading: false,
    activeNavigator: undefined,
    user: isAuthenticated ? {access_token: token(roles)} : undefined,
    signinRedirect: vi.fn(),
    removeUser: vi.fn(),
  });
};

// a fresh store per test: the app state set by one test must not carry over to the next
const renderApp = () => render(<Provider store={makeStore()}><App/></Provider>);

// the portal (start page) loads the communities
beforeEach(() => {
  window.history.pushState({}, "", "/");
  stubEegService({getEeg: async () => []});
});

test('redirects to the sign-in when not authenticated', () => {
  setAuth(false);
  renderApp();
  expect(mockAuth.signinRedirect).toHaveBeenCalledTimes(1);
});

test('shows the access-denied page without the role superuser', () => {
  setAuth(true, ["offline_access"]);
  renderApp();
  expect(screen.getByText("Kein Zugriff auf das Verwaltungsportal")).toBeInTheDocument();
  expect(mockAuth.signinRedirect).not.toHaveBeenCalled();
});

test('shows the portal with its sidebar for a superuser', () => {
  setAuth(true, ["superuser"]);
  renderApp();
  expect(screen.getByText("Faktura Admin")).toBeInTheDocument();
  expect(screen.queryByText("Kein Zugriff auf das Verwaltungsportal")).not.toBeInTheDocument();
});

test('opens the portal on the start address, marked in the menu', async () => {
  setAuth(true, ["superuser"]);
  renderApp();
  expect(window.location.pathname).toBe("/portal");
  expect(await screen.findByText("Keine Gemeinschaften")).toBeInTheDocument();
  expect(screen.getByRole("link", {name: "Gemeinschaften"})).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", {name: "Energiedaten löschen"})).not.toHaveAttribute("aria-current");
});

test('opens the menu group of a registration page and marks the page', async () => {
  window.history.pushState({}, "", "/registration/accounts");
  stubEegService({getEeg: async () => [], getOperators: async () => []});
  setAuth(true, ["superuser"]);
  renderApp();
  expect(await screen.findByRole("link", {name: "EEG Accounts"})).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", {name: "EEG registrieren"})).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("link", {name: "Gemeinschaften"})).not.toHaveAttribute("aria-current");
});

test('shows the group "Betrieb" in the menu', () => {
  setAuth(true, ["superuser"]);
  renderApp();
  expect(screen.getByText("Betrieb")).toBeInTheDocument();
  expect(screen.getByRole("link", {name: "Energiedaten löschen"})).toBeInTheDocument();
});
