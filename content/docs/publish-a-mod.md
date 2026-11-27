# Publish a mod

Register a public GitHub repository once, then publish each version from that repository. Only signed, reviewed releases appear on Discover.

## 1. Prepare the repository

1. Put your mod in a public GitHub repository where you have admin access. Commit its `sunrise-mod.toml` and, for a native mod, its source and lockfile.
2. Add `page.toml` beside the manifest. It needs a summary of at least 25 characters, a Markdown description of at least 125 characters and at least one PNG or JPEG screenshot under `page/`, each at most 5 MiB. You can use up to eight categories from the [registry's categories](https://github.com/sunrise-org/sunrise-mods/blob/main/registry/categories.toml) for your mod kind. For example:

   ```toml
   summary = "Shows recipes and uses for every item."
   description = """
   Browse recipes and see where each ingredient is used. Open your inventory and
   select an item to find its recipes without leaving the game.
   """
   categories = ["utility"]

   [[screenshots]]
   path = "page/recipes.png"
   caption = "The recipe view"
   ```

   Optional `name`, `authors`, `homepage` and `issues` fields override the manifest's values.
3. In the package folder, run `cargo sunrise-mod release setup`. Commit the generated GitHub Actions workflow and push it to the default branch, along with the manifest, page and screenshots. If the repository holds several mods, run setup in each package folder.

## 2. Register

Open [Submit a mod](/mods/submit), sign in with GitHub and enter the repository URL. Select **Register repository** and authorize the same GitHub account. GitHub confirms that the account administers a public repository, and nothing else is checked: the registry reads no file in your repository. A registration that passes its checks is merged on its own, and a repository that is already registered, or has an open registration, is told so.

You can also register by opening a [Register a repository](https://github.com/sunrise-org/sunrise-mods/issues/new?template=register.yml) issue on sunrise-org/sunrise-mods, from a GitHub account that administers the repository. Without a browser, for example from an agent, open it with the [GitHub CLI](https://cli.github.com/). `gh issue create --template` cannot fill an issue form's fields, so write the body with the form's heading:

```sh
gh issue create -R sunrise-org/sunrise-mods \
  --title "Register <owner>/<repository>" \
  --body "### Repository

https://github.com/<owner>/<repository>"
```

Only the **Repository** heading is read. If the registry is busy or GitHub is slow, the registration may not go through, and nothing asks again for you: try again later.

Registering lists nothing: it only adds the repository to the ones the registry watches for releases. Your project appears on Discover once its first release is reviewed and merged, and that is when its ID, kind, page, screenshots and release workflow are checked.

## 3. Release

Run `cargo sunrise-mod release <version>` in the package folder. It pushes a version tag (`v<version>` at the root, or `<id>/v<version>` for a subfolder). The shared GitHub Actions workflow builds and signs the package and its page using a GitHub artifact attestation. You do not need a signing key or a binary upload. A native mod ships as signed source; the launcher builds it for the player's game.

The registry bot checks the release and opens a pull request. A reviewer checks the release before it is listed. Use the same release command for the next version; you do not need to register again.

## Reports and takedowns

Anyone can report a project from its page with **Report it**.
