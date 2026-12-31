const path = require('node:path');

const { projects } = require('./jest.config.js');

const mutated = projects.filter((project) => ['domain', 'client'].includes(project.displayName));

const environments = new Set(mutated.map((project) => project.testEnvironment));
if (environments.size !== 1) {
  throw new Error(`Stryker runs one environment, the mutated projects use ${[...environments]}`);
}

const packageDirectory = (project) => project.rootDir.replace('<rootDir>/', '');

const scoped = (project) =>
  Object.entries(project.transform).map(([pattern, transformer]) => [
    `/${packageDirectory(project)}/.*${pattern}`,
    transformer,
  ]);

const transform = Object.fromEntries([
  ...mutated.flatMap(scoped),
  ...mutated.flatMap((project) => Object.entries(project.transform)),
]);

module.exports = {
  testEnvironment: [...environments][0],
  transform,
  setupFiles: ['jest.actEnvironment.js', 'jest.networkGlobals.js'].map((file) =>
    path.join(__dirname, file),
  ),
  roots: mutated.map((project) => project.rootDir),
  resolver: path.join(__dirname, 'jest.stryker.resolver.js'),
};
