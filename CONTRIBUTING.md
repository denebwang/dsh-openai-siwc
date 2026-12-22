# Contributing

Thanks for helping! Issues and pull requests are welcome. This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ground rules

- **The official SIWC documentation is the only protocol source.** Cite the page for any endpoint, parameter, or behavior you add. If the docs are silent, say so and, where possible, back it with an observation recorded in [`docs/research/openai-siwc-protocol.md`](docs/research/openai-siwc-protocol.md) §16.
- **Do not bypass server controls** (eligibility, model access, rate or usage limits) and do not reuse other tools' credentials or ChatGPT web endpoints.
- **Never commit real tokens**, authorization codes, callback URLs, credential files, or logs from a real session. Tests use the mock in `tests/helpers/mock-openai.ts`.
- Keep the plugin free of DSH core changes; use the public services (`ctx.llm`, `ctx.credentials`, `ctx.authorization`, `ctx.commands`, `ctx.attachments`).

## Development

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check   # typecheck + tests + build
```

Add or update tests with every behavior change. Tests must stay offline and must not touch a real `~/.dsh` (the test setup points `DSH_HOME` at a temp directory).

## Pull requests

- One focused change per PR, with a short description of the why.
- Update `README.md` and `README.zh.md` together when user-facing behavior changes, and add an entry under "Unreleased" in [CHANGELOG.md](CHANGELOG.md).
- CI (typecheck, tests, build on Node 22 and 24) must pass.

## Releasing (maintainers)

1. Update `version` in `package.json` and move the "Unreleased" notes in `CHANGELOG.md` under the new version.
2. Run the typecheck, tests, and build; commit the release and push it to `main`.
3. This fork is installed from `main`: `github:denebwang/dsh-openai-siwc#main`. Installation compiles `lib/` with the `prepare` script, so do not commit `lib/`. DSH Plugin Market offers the new commit to profiles installed with `#main`.
4. Do not publish this fork to npm under `@hackforjoy/dsh-openai-siwc`: that npm package belongs to the original project. The tag-driven `release` workflow is inherited from upstream and is not part of this fork's normal release flow. A reproducible install can pin a full commit SHA in the Git spec.

When the DSH SDK version changes, update the exact `@deepseek-ai/*` peer and dev versions, re-run the tests, and verify against the matching DSH release before publishing.
