# Persona Forge authored coverage

Run `npm ci --prefix .github/coverage --ignore-scripts` and
`npm --prefix .github/coverage run coverage` with Node 24.

The report counts authored app and preview server sources, with unloaded
modules counted as zero and checked-in TypeScript output not counted twice.
The isolated tests use deterministic fixtures and loopback requests. They
cover editor state, rendering logic, and exports, not GPU output or visual
fidelity. Existing project checks remain unchanged.
