# Hosts

The compiled slices are built for these computers, the game's and, where listed, the dedicated server's:

| Computer | Target | Game | Dedicated server |
|---|---|---|---|
| Linux, x86-64 | `x86_64-unknown-linux-gnu` | yes | yes |
| Windows, x86-64 | `x86_64-pc-windows-gnu` | yes | no |
| macOS, Apple silicon | `aarch64-apple-darwin` | yes | no |

Building a native mod requires a matching prebuilt game slice. Sunrise does not publish game or SDK builds for
Intel Macs, Windows on ARM or musl Linux. Dedicated server slices are available only for Linux x86-64.

Authoring a mod can use the API source in `.sunrise/sdk/` on any host where Cargo runs. Running native
`cargo sunrise-mod check` or `cargo sunrise-mod build` requires matching compiled SDK slices for the target host.
