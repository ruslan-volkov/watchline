import type { TestInstance } from 'test-renderer';

export const renderedTexts = (screen: TestInstance): string[] =>
  screen
    .queryAll((node) => node.type === 'Text')
    .flatMap((node) => node.children)
    .filter((child) => typeof child === 'string');
