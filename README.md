# Formerly a Republic

Found a country with your friends, run it for about 17 years, and argue about who ruined it.

**State:** stage 1, step 2. The republic is playable against bots, in plain text and buttons. No online play and no art yet.

- `src/rules/` the whole game, no graphics. `data.js` holds every tunable number (`TUNE`).
- `src/ui/` the plain one-screen version.
- `tools/report.js` plays bot games and prints a balance report. `tools/moves.js` shows what each move is worth, `tools/deeds.js` where legacy comes from.
- `npm test` runs the rule tests.

To play locally: `python3 -m http.server` in this folder, then open the address it prints.
