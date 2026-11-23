# APIs at a glance

Find the Sunrise API you need and check its reference for what you can call, read or write, and what may change between releases.

## What you can build on

| Surface | For | Contract | Stability |
| --- | --- | --- | --- |
| Mods | Mod authors | A `.smod` can contain [assets and data](/docs/modding/how-to/content-mods), [native Rust source](/docs/modding/start/first-mod) using the typed mod API, or both. `cargo sunrise-mod native-build` compiles native code against the SDK for the target game build. | Preview (content), experimental (native) |
| [Shader API](/docs/api/shaders) | Shader pack authors | WGSL shader stages and the shader pack format. See the [0.1 reference](/docs/api/shaders-reference) and the [0.2 reference](/docs/api/shaders-reference-0.2). | Experimental |
| [Server API](/docs/api/server) | Hosts, panels and bots | Commands, `server.toml` and the local HTTP control API (`/api/v1`), in the [server reference](/docs/api/server-reference). | Stable |
| [Engine command](/docs/api/engine-command) | Server management tools | JSON output from `sunrise-server engine-command`, which reports the command a server would run without starting it. | Experimental |
| [Agent control API](/docs/api/agent-control) | Agents, scripts and test tools | `sunrise-ctl` commands and MCP tools for controlling a running game. | Preview |
| [Launcher API](/docs/api/launcher) | Scripts and pack makers | Commands and MCP tools for working with the Sunrise Launcher. | Preview |
| [Launch API](/docs/api/launch) | Tools that start Sunrise | Game options, session JSON, exit codes and resource preparation. See the [launch guide](/docs/api/launch-guide) and [launch reference](/docs/api/launch-reference). | Experimental |
| [Content API](/docs/api/content) | Installers | What a build can load, where to install it, and how to enable or disable it. See also the [registry index and `.spack` format](/docs/api/mod-index). | Experimental |
| [Preparation commands](/docs/api/prepare-extras) | Installers and build tools | JSON replies for `sunrise-prepare` commands that report required files, check missing extras and prepare optional resources. | Experimental |
| [Release manifest](/docs/api/release-file) | Tools that find and verify builds | `sunrise-release.json` describes the build and its assets and is covered by the signed release checksums. | Experimental |
| [Pack tooling](/docs/api/port-pack) | Pack migration tools | JSON replies from `sunrise-port-pack` for tasks such as inventory, reports and checks. | Experimental |
| [Data formats](/docs/api/data-formats) | Tools that read Sunrise files | Benchmark reports, settings and release checksums. World saves use vanilla's format. | Per format |

See the [API portal](/docs/api) for the full reference. If you want to play with mods or host a server, start with [Mods](/docs/mods) or [Host a server](/docs/hosting).

## What the levels mean

- **Stable**: breaking changes require a new major version and a deprecation period.
- **Preview**: breaking changes require a new version line and a deprecation period.
- **Experimental**: the contract may change in any release.

Check the reference for the version of the surface you use rather than relying on the game release number alone. For example, the server control API names its major version in the URL (`/api/v1`), and a native mod binary targets the exact game build it was compiled for. See [stability and versioning](/docs/api/stability) for the full policy.

## How they are designed

Each API starts from what its users need to do. Vanilla Minecraft 26.3 is the reference for game concepts such as IDs, commands and data packs.

Content-only mods are data and run no native code. Native mods run with your own rights, so build and load only code you trust. Generated references use the same definitions as the programs they describe; for example, the server reference comes from the command help, settings template and route table.
