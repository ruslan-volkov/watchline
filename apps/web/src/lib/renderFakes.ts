export const loaded = <T>(data: T) => ({
  isPending: false,
  isError: false,
  data,
  refetch: jest.fn(),
});

export const buttonNamed = (name: string) =>
  [...document.querySelectorAll('button')].find((found) => found.textContent === name);
