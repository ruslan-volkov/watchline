/** @jest-environment jsdom */
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act } from 'react';
import { createRoot } from 'react-dom/client';

import { reportRenderErrors } from './renderErrors';

const failure = new Error('render failed');

function Broken(): never {
  throw failure;
}

async function renderAt(path: string, report: (error: unknown) => void) {
  const rootRoute = createRootRoute({ component: Outlet, ...reportRenderErrors(report) });
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => 'home' }),
      createRoute({ getParentRoute: () => rootRoute, path: '/broken', component: Broken }),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const container = document.createElement('div');
  await act(async () => {
    createRoot(container).render(<RouterProvider router={router} />);
    await router.load();
  });
  return container;
}

describe('reportRenderErrors', () => {
  beforeAll(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  });
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('reports an error a route throws while rendering, and shows the error page', async () => {
    const report = jest.fn();

    const container = await renderAt('/broken', report);

    expect(report).toHaveBeenCalledWith(failure);
    expect(container.textContent).toContain('Something went wrong');
  });

  it('reports nothing while every route renders', async () => {
    const report = jest.fn();

    const container = await renderAt('/', report);

    expect(report).not.toHaveBeenCalled();
    expect(container.textContent).toBe('home');
  });
});
