export const settle = (item: number) =>
  new Promise((resolve) => setTimeout(resolve, item === 2 ? 0 : 5));

export const afterwards = () => new Promise((resolve) => setTimeout(resolve, 20));
