# Which project is which

This repository holds two separate websites.

- **Rink Rivals / Arcade Rivals** (kids' gaming site): the `rink-rivals/` folder, its game server in `rink-rivals-rooms/`, and build scripts in `tools/`.
  It lives on the branch `claude/rink-rivals-cloudflare-site-54gma2`. It is **not** on `master`.
- **Waterworks** (landscaping business): the files in the repository root, on `master`. Leave these alone when working on Rink Rivals.

If `rink-rivals/` is missing, you are on the wrong branch:

    git fetch origin claude/rink-rivals-cloudflare-site-54gma2
    git checkout claude/rink-rivals-cloudflare-site-54gma2

# Working on Rink Rivals

- Pull before you start. More than one chat works on this branch, so never force-push it.
- If your session is only allowed to push to its own branch, push there and tell the owner which branch it is.
- Keep content kid-safe and original.
- Never commit tokens, keys or passwords, and never ask the owner to paste one in chat.

# Putting it online

**A push to `claude/rink-rivals-cloudflare-site-54gma2` publishes by itself** through `.github/workflows/publish-rink-rivals.yml`, so test before you push.
It publishes the site when `rink-rivals/` or `tools/` changes, and the game server when `rink-rivals-rooms/` changes.
It needs the repository secret `CLOUDFLARE_API_TOKEN`. Without it the run ends with a warning and nothing is published: say plainly that the work is saved but not live.

- `bash tools/deploy.sh --check` builds the site without publishing it. It needs no keys. Run it before you push.
- `bash tools/deploy.sh` publishes by hand to rink-rivals.pages.dev and arcade-rivals.pages.dev. It needs `CLOUDFLARE_API_TOKEN` in the environment.
- The relay key (backup route for chat and online play) is the `RELAY_KEY` secret on both Cloudflare Pages projects. It is never in this public repository.
- Do not upload the `rink-rivals/` folder directly: the build step adds versioned files the pages rely on.
