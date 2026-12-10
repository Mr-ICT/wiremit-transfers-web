## What

One or two sentences: what this PR adds or changes.

## Why

The task (W3-T1) and the reason behind any design choice.

## How to test

- Vercel preview: <link posted by Vercel>
- Local: pnpm dev against the API in Docker; steps to click through

## Screenshots

Before / after for any visible change.

## Checklist

- [ ] Commits follow type(scope): summary, each one passes lint, typecheck and tests
- [ ] Import rules respected (pnpm lint passes, incl. boundaries)
- [ ] API calls go through shared/api; no token or secret reaches the browser
- [ ] Loading, empty and error states handled
- [ ] No secrets, no console.log, no AI attribution
