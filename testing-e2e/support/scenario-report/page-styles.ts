/** The colors of the shop (web/src/app/app-styles.css). */
export const pageStyles = `
:root {
  --paper: #f6f7f4; --surface: #fff; --line: #dde1da; --ink: #17211d; --ink-soft: #55615b;
  --brand: #0f5c4a; --brand-soft: #e1efea; --danger: #b3261e; --danger-soft: #fbeae8; --warning: #7a4b00; --warning-soft: #fdf1d8;
  --nav-height: calc(var(--row-count) * 2.75rem);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: calc(var(--nav-height) + 1rem); }
body { margin: 0; padding-top: var(--nav-height); background: var(--paper); color: var(--ink); font: 1rem/1.5 "Be Vietnam Pro", ui-sans-serif, system-ui, sans-serif; }
:focus-visible { outline: 3px solid var(--brand); outline-offset: 2px; }
section:focus { outline: none; }
.hidden-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

nav { position: fixed; inset: 0 0 auto; z-index: 1; height: var(--nav-height); background: var(--surface); border-bottom: 1px solid var(--line); }
.link-row { display: flex; align-items: center; gap: .5rem; height: 2.75rem; max-width: 76rem; margin: 0 auto; padding-left: 1rem; }
.app-name { flex: none; min-width: 3.5rem; font-size: .9375rem; font-weight: 700; }
nav ul { position: relative; display: flex; gap: .25rem; height: 100%; margin: 0; padding: 0; overflow-x: auto; list-style: none; scrollbar-width: none; }
nav a { display: flex; align-items: center; gap: .4rem; height: 100%; padding: 0 .75rem; border-bottom: 3px solid transparent; color: var(--ink-soft); font-size: .9375rem; font-weight: 500; text-decoration: none; white-space: nowrap; }
nav a:hover { color: var(--ink); background: var(--paper); }
nav a:focus-visible { outline-offset: -3px; }
nav a[aria-current] { color: var(--brand); border-color: var(--brand); }

main, footer { max-width: 76rem; margin: 0 auto; padding: 0 1rem; }
header { padding: 2.5rem 0 1rem; }
h1, h2, h3, h4, p, dl, dd { margin: 0; }
h1, h2, h4 { display: flex; align-items: center; gap: .5rem; }
h1 { font-size: 2rem; line-height: 1.2; text-wrap: balance; }
.report-kind { margin-bottom: .5rem; color: var(--ink-soft); }
.result-counts { margin-top: .5rem; font-weight: 500; }
dl { display: flex; flex-wrap: wrap; gap: .5rem 2.5rem; margin-top: 1.25rem; }
dt { color: var(--ink-soft); font-size: .875rem; }
.reading-help { margin-top: 1.25rem; color: var(--ink-soft); }

.sign { display: inline-grid; flex: none; place-items: center; width: 1.35em; height: 1.35em; border-radius: 50%; background: var(--brand-soft); color: var(--brand); font-size: .8em; font-weight: 700; line-height: 1; }
.sign.failed { background: var(--danger); color: #fff; }
.sign.flaky { background: var(--warning-soft); color: var(--warning); }
.sign.skipped { background: var(--line); color: var(--ink-soft); }

section { margin-top: 2.5rem; padding-top: 1.5rem; border-top: 1px solid var(--line); }
h2 { font-size: 1.5rem; line-height: 1.3; }
.case-count { color: var(--ink-soft); }
[role=tablist] { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1rem; }
[role=tab] { display: flex; align-items: center; gap: .5rem; max-width: 24rem; padding: .5rem .875rem; border: 1px solid var(--line); border-radius: .5rem; background: var(--surface); color: var(--ink); font: inherit; font-size: .9375rem; line-height: 1.35; text-align: left; cursor: pointer; }
[role=tab]:hover { border-color: var(--brand); }
[role=tab][aria-selected=true] { border-color: var(--brand); background: var(--brand-soft); box-shadow: inset 0 0 0 1px var(--brand); font-weight: 600; }
[aria-selected=true] .sign.passed { background: var(--surface); }
[role=tabpanel] { margin-top: 1.25rem; }
.run-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 30rem), 1fr)); gap: 1rem; align-items: start; }
.screen-run { min-width: 0; padding: 1rem; border: 1px solid var(--line); border-radius: .75rem; background: var(--surface); }
h4 { font-size: 1rem; }
.run-facts { color: var(--ink-soft); font-size: .875rem; }
.skip-reason { margin-top: .5rem; }
.error-text { max-height: 20rem; margin: .75rem 0 0; padding: .75rem; overflow: auto; border-radius: .5rem; background: var(--danger-soft); font: .8125rem/1.5 ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
.picture-list { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: .75rem; }
.picture-button { flex: 0 1 auto; padding: 0; border: 1px solid var(--line); border-radius: .5rem; overflow: hidden; background: var(--paper); cursor: zoom-in; }
.picture-button img { display: block; max-width: 100%; max-height: 18rem; }
details { margin-top: .75rem; }
summary { width: fit-content; color: var(--brand); font-weight: 500; cursor: pointer; }
ol { margin: .5rem 0 0; padding-left: 1.75rem; font-size: .875rem; }
li::marker { color: var(--ink-soft); }
.step-title { overflow-wrap: anywhere; }
.step-time { color: var(--ink-soft); white-space: nowrap; }
.failed-step > .step-title { color: var(--danger); font-weight: 600; }
footer { margin-top: 3rem; padding-block: 1.5rem 3rem; border-top: 1px solid var(--line); color: var(--ink-soft); font-size: .875rem; }
footer a { color: var(--brand); }
dialog { max-width: min(96vw, 80rem); max-height: 94vh; padding: 1rem; border: 0; border-radius: .75rem; background: var(--surface); cursor: zoom-out; }
dialog::backdrop { background: rgb(23 33 29 / .7); }
dialog img { display: block; max-width: 100%; margin-top: .75rem; }
.close-button { padding: .375rem .875rem; border: 1px solid var(--line); border-radius: .5rem; background: var(--surface); color: var(--ink); font: inherit; cursor: pointer; }

@media (max-width: 40rem) { h1 { font-size: 1.5rem; } header { padding-top: 1.5rem; } }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
@media print { nav, dialog, [role=tablist] { display: none; } body { padding-top: 0; } [role=tabpanel][hidden] { display: block; } h3.hidden-text { position: static; width: auto; height: auto; clip-path: none; white-space: normal; } }
`;
