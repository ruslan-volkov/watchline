const FIRST_RENDER_LOADS_REACT_NATIVE_MS = 30_000;

export function renderOnceBeforeTests(render: () => Promise<unknown>) {
  beforeAll(render, FIRST_RENDER_LOADS_REACT_NATIVE_MS);
}
