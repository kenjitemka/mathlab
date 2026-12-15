# three.js r187 (vendored, unmodified)

Used only by `js/pet3d.js` (the 3D pet in the pet room). Loaded lazily with `import()`; no other page fetches it.

- Version: `three@0.187.0` (REVISION 187), licence MIT (see `LICENSE`).
- Source: the official npm package tarball `three-0.187.0.tgz`, files `package/build/three.module.js`,
  `package/build/three.core.js` and `package/LICENSE`, copied byte for byte. The package ships no `.min` builds.
- `three.module.js` imports `./three.core.js`; both must stay in this folder under these names.
- The folder is named after the version (`vendor/three/r187/`): `vercel.json` serves it with
  `Cache-Control: public, max-age=31536000, immutable`. Never change a file in place; an upgrade goes into a new folder
  (`r188/` ...) with its own rule, and `js/pet3d.js` is pointed at it.

| file | bytes | sha256 |
| --- | ---: | --- |
| `three.module.js` | 658900 | `104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341` |
| `three.core.js` | 1474799 | `613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578` |
| `LICENSE` | 1081 | `8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc` |

`test/pet3d.test.js` asserts these checksums. Do not edit, re-format or minify these files: to upgrade, replace all three
from one official package and update the table and the test together.
