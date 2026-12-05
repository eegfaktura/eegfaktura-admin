import React from "react";
import {render, screen} from "@testing-library/react";
import {Provider} from "react-redux";
import {MemoryRouter, Route, Routes} from "react-router";
import {makeStore} from "../../redux/store";
import {selectGridOperators} from "../../redux/features/eegStateSlice";
import {stubEegService} from "../../testUtils";
import RegistrationPageLayout from "./RegistrationPageLayout";

// The grid operators of the registration forms: a failed load is said, not an empty selection without a reason.

const mount = () => {
  const store = makeStore()
  render(
    <Provider store={store}>
      <MemoryRouter><Routes><Route path="/" element={<RegistrationPageLayout/>}/></Routes></MemoryRouter>
    </Provider>
  )
  return store
}

it("keeps the grid operators for the forms", async () => {
  stubEegService({getOperators: async () => [{id: "AT003000", name: "Netz Oberösterreich GmbH"}]})
  const store = mount()

  await vi.waitFor(() => expect(selectGridOperators(store.getState())).toHaveLength(1))
  expect(screen.queryByRole("alert")).not.toBeInTheDocument()
})

it("says when the grid operators cannot be loaded", async () => {
  stubEegService({getOperators: async () => { throw new Error("502") }})
  mount()

  expect(await screen.findByRole("alert")).toHaveTextContent("Netzbetreiber konnten nicht geladen werden")
})
