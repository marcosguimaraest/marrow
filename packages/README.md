# Repository packages

Each tool under `packages/` owns its executable code, runtime configuration, and operating guide. Marrow's application suites and fixtures live under `tests/`. [Suite layout](../docs/testing.md#suite-layout)

| Package | Owns |
| --- | --- |
| [Bombadil](bombadil/README.md) | The exploratory test runner, its WSL server, and trace inspection and replay. [Marrow specs and fixtures](../tests/bombadil/) |
