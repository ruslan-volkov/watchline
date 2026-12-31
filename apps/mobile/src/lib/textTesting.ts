import type { TestInstance } from 'test-renderer';

export const texts = (screen: TestInstance) =>
  screen.queryAll((n) => n.type === 'Text').flatMap((n) => n.children);
