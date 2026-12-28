# Formerly a Republic

Found a country with your friends, run it for about 17 years, and argue about who ruined it.

Play: https://cjguider2007.github.io/formerly/

**State:** stage 1, step 4. Four governments, playable online with 3 to 6 people or alone against bots. Text and buttons only; the art comes next.

- `src/rules/` the whole game, no graphics. `data.js` holds every tunable number (`TUNE`).
- `src/core/match.js` one game from founding to history book. The same turns always give the same game, so solo, online and rejoining all use it.
- `src/net/` sign-in, rooms and sealed turns (`table.js`), the real back end (`fire.js`) and the test one (`fake.js`).
- `src/ui/` the screens. `src/art/face.js` draws the portraits.
- `old/1/` the version before the twelve laws, kept so games started in it can finish. Raise `REV` in `src/net/table.js` and add a new `old/` copy whenever the game rules change.
- `firestore.rules` database security. Paste into Firebase console > Firestore > Rules after any change, then Publish.
- `npm test` runs the rule, match and cheating tests. `npm run serve`, then open `localhost:8200/?fake=Ann` and `?fake=Bob` in two windows to test online play without Firebase.
- `tools/report.js` balance report (`--govs` compares governments). `tools/moves.js`, `tools/deeds.js` for detail.
