---
"jsonc-eslint-parser": patch
---

fix: `getStaticJSONValue` no longer drops a `__proto__` property (or changes the prototype of the result); it is now returned as an own property like `JSON.parse` does
