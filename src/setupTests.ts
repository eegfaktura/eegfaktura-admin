// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom/vitest';

// zustand stores (the edit dialogs) are module singletons: every test starts with them in their initial state, as in
// zustand's testing guide (a mock of create that remembers each store)
const storeResets = vi.hoisted(() => [] as (() => void)[]);
vi.mock("zustand", async (importOriginal) => {
  const zustand = await importOriginal<typeof import("zustand")>();
  const create = ((init: any) => {
    const store = zustand.create(init);
    storeResets.push(() => store.setState(store.getInitialState(), true));
    return store;
  }) as typeof zustand.create;
  return {...zustand, create};
});
beforeEach(() => storeResets.forEach(reset => reset()));
