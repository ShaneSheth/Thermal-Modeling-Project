// All modules and styles for this release live in the same immutable directory.
try { await import("./workshop.mjs"); document.documentElement.dataset.release="release-20261212-r2"; } catch (error) { console.error("Simulator initialization failed",error); document.getElementById("release-error").hidden=false; }
