# Persona Forge authored coverage

Run `npm ci --prefix .github/coverage --ignore-scripts` and
`npm --prefix .github/coverage run coverage` with Node 24.

The report counts authored app and preview server sources, with unloaded
modules counted as zero and checked-in TypeScript output not counted twice.
The isolated tests use deterministic fixtures and loopback requests. They
cover editor state, rendering logic, and exports, not GPU output or visual
fidelity. Existing project checks remain unchanged.


To include the real browser runtime in the same authored counters:

```sh
npm --prefix .github/coverage exec -- playwright install chromium --only-shell
npm --prefix .github/coverage run coverage -- --browser
```

For a preinstalled Chromium, set `CHROMIUM_EXECUTABLE` to its executable path.
The browser test uses an ephemeral loopback server, a software WebGL adapter,
and an explicitly forced Canvas 2D fallback. It checks visible editor state
and exported files, not hardware performance or visual fidelity. Its staging
directory and downloads are temporary.

Both reports are non-blocking in pull request CI. The browser report merges
counters from the fixture suite and the two Chromium rendering paths without
changing the authored source list or counting generated JavaScript twice.

### Coverage boundaries

The remaining defensive branches are counted. The preview server's final
containment check repeats the earlier rejection of dot-leading components and
alternate separators. In the version 1 renderer, normalization and alternate
axis selection defend against degenerate or nearly depth-aligned geometry;
the supported presets and validated proportions generate nondegenerate limbs.

The eyelid helper's sole caller always supplies the lash flag. All callers of
the experimental procedural fiber writer use the narrow form; its uncalled
wide form remains in scope. The procedural hair sampler retains fallbacks
for a collapsed UV interval and a draw beyond accumulated triangle area;
neither occurs with the supplied finite scalp data and its bounded RNG.

The editor always replaces an empty name with a nonempty default, and replaces
unsupported filename characters with hyphens rather than removing them.
A few renderer guards handle engine state that does not arise from normal
app startup: a missing manifest morph map (the eye and expression rigs require
it), a missing dictionary on a mesh with active morph influences (Three.js
initializes them together), and absent numeric opacity (standard Three.js
materials supply it). The stock glTF loader supplies a single material per
primitive; the reimport preview tests both single-material and multi-material
meshes and releases their textures after use.
