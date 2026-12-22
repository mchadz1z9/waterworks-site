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

Pushing to GitHub saves the work but does **not** update the live site.

- `bash tools/deploy.sh --check` builds the site without publishing it. It needs no keys.
- `bash tools/deploy.sh` publishes to rink-rivals.pages.dev and arcade-rivals.pages.dev. Publish only when the owner asks.
  It needs `CLOUDFLARE_API_TOKEN` and `RELAY_KEY` in the environment, and stops without publishing if either is missing.
  Without the relay key, the backup route for chat and online play would break.
- Do not upload the `rink-rivals/` folder directly: the build step adds versioned files the pages rely on.
- If you cannot publish, push your work and say plainly that it is saved but not live.
