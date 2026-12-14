# Wedding invitation editing and deployment

The user's workroom edits, uploaded photos, music, wording, and layout are the source of truth. Preserve them before applying any requested change.

Before editing or deploying, inspect `.workroom/project` (including uncommitted edits), `workroom-source`, and `gh-pages`. Do not assume `main` contains the latest user content. Integrate the newest user source into `main` first and compare the user copy and public asset bytes before publishing. Never replace user assets or settings with the original template.

The workroom preview is built from `.workroom/project`. The workroom publishes source to `workroom-source` and static output to `gh-pages`. GitHub Actions can deploy `main` to the same public URL. They are not separate sites. Before deploying main, synchronize the latest customer source and ensure it remains usable in the workroom.

Use the existing link-copy toast as the shared bottom-center feedback style. Image URLs must change when uploaded content changes so cached template photos cannot persist.
