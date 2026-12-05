import React from "react";
import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import {Provider} from "react-redux";
import {makeStore} from "../../redux/store";
import RegistrationProvider from "../../hooks/RegistrationContext";
import RegistrationPage from "./Registration.page";
import {APIError} from "../../services/eeg.service";
import {stubEegService} from "../../testUtils";

// After a registration the form is empty again (admin 261205-mm4): on success and after an error other than
// "EEG exists" (the form of the EEG itself stays then, for a correction).

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), {target: {value}})

// a complete form that is not from an Excel list, filled by hand; ends on the last step
const fillByHand = async () => {
  render(
    <Provider store={makeStore()}>
      <RegistrationProvider><RegistrationPage/></RegistrationProvider>
    </Provider>
  )
  type("Kurzname", "Sonne")
  type("EEG Beschreibung", "Sonne")
  type("RC-Nummer", "RC100100")
  type("Gemeinschafts-ID", "AT003000100100")
  fireEvent.click(screen.getByText("Weiter"))
  await screen.findByLabelText("Vorname")
  type("Vorname", "Anna")
  type("Nachname", "Berg")
  type("E-Mail", "a@b.at")
  type("IBAN", "AT611904300234573201")
  type("Konto Inhaber", "Anna Berg")
  fireEvent.click(screen.getByText("Weiter"))
  await screen.findByText("Registrieren")
  const operator = screen.getByLabelText("Netzbetreiber-ID")
  fireEvent.change(operator, {target: {value: "AT003000"}})
  fireEvent.keyDown(operator, {key: "Enter"})
  type("Netzbetreiber-Name", "Netz OÖ")
  type("Passwort", "geheim-123")
  type("Passwort bestätigen", "geheim-123")
}

// the steps are empty again; a step is left only with its required fields, so they are typed to see the next one
const emptyAgain = async () => {
  await waitFor(() => expect(screen.getByLabelText("Kurzname")).toHaveValue(""))
  type("Kurzname", "Wind")
  type("EEG Beschreibung", "Wind")
  type("RC-Nummer", "RC100200")
  type("Gemeinschafts-ID", "AT003000100200")
  fireEvent.click(screen.getByText("Weiter"))
  await screen.findByLabelText("Vorname")
  expect(screen.getByLabelText("Vorname")).toHaveValue("")
  expect(screen.getByLabelText("IBAN")).toHaveValue("")
  type("Vorname", "Max")
  type("Nachname", "Neu")
  type("E-Mail", "m@n.at")
  type("IBAN", "AT611904300234573201")
  type("Konto Inhaber", "Max Neu")
  fireEvent.click(screen.getByText("Weiter"))
  await screen.findByText("Registrieren")
  expect(screen.getByLabelText("Passwort")).toHaveValue("")
  expect(screen.getByLabelText("Passwort bestätigen")).toHaveValue("")
}

it("empties the form after a successful registration", async () => {
  const register = vi.fn().mockResolvedValue(undefined)
  stubEegService({registerEeg: register})
  await fillByHand()
  fireEvent.click(screen.getByText("Registrieren"))
  await waitFor(() => expect(register).toHaveBeenCalledTimes(1))
  await emptyAgain()
})

it("empties the form after an error other than EEG exists, keeps it for EEG exists", async () => {
  const register = vi.fn().mockRejectedValueOnce(new APIError(409, 409, "exists")).mockRejectedValueOnce(new APIError(500, 500, "x"))
  stubEegService({registerEeg: register})
  await fillByHand()
  fireEvent.click(screen.getByText("Registrieren"))
  await waitFor(() => expect(register).toHaveBeenCalledTimes(1))
  expect(screen.getByLabelText("Passwort")).toHaveValue("geheim-123")
  fireEvent.click(screen.getByText("Registrieren"))
  await waitFor(() => expect(register).toHaveBeenCalledTimes(2))
  await emptyAgain()
})
