export const settled = () => new Promise((resolve) => setTimeout(resolve, 50));
export const flushed = () => new Promise((resolve) => setTimeout(resolve, 0));
