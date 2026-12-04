// The Jest config Stryker runs each mutant against: only the projects of the mutated
// packages, read from the root config so `npx jest` and Stryker cannot drift.
//
// Stryker's Jest runner takes one flat config, not `projects` (its per-test coverage hooks
// go on the top-level config only), so the projects are merged into one config with a root
// per package.
const path = require('node:path');

const { projects } = require('./jest.config.js');

const mutated = projects.filter((project) => ['domain', 'client'].includes(project.displayName));

// The settings the mutated projects share; each project only differs by package.
const { displayName, rootDir, moduleNameMapper, ...shared } = mutated[0];

module.exports = {
  ...shared,
  roots: mutated.map((project) => project.rootDir),
  // Replaces each project's moduleNameMapper, which is per-project and so cannot be merged.
  resolver: path.join(__dirname, 'jest.stryker.resolver.js'),
};
