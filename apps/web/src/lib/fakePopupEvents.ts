import { act } from 'react';

export async function settlePopups() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
}

export function pressKey(key: string) {
  return act(async () => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
}
