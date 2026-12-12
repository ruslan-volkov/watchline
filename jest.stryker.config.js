const path = require('node:path');

const { projects } = require('./jest.config.js');

const mutated = projects.filter((project) => ['domain', 'client'].includes(project.displayName));

const { displayName, rootDir, moduleNameMapper, ...shared } = mutated[0];

module.exports = {
  ...shared,
  roots: mutated.map((project) => project.rootDir),
  resolver: path.join(__dirname, 'jest.stryker.resolver.js'),
};
