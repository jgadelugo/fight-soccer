# Release v43

[Colombia and Mexico](colombia-mexico.md) · [Release v42](release-v42.md)

Two new chapters in the Road to Legend, in Classic and Rookie careers. Everything else plays as in v42.

## Release notes

- **Colombia: La Vuelta** opens when Venezuela is won. Eight matches in Bogotá, Medellín and Cartagena: tejo targets that go BOOM, a tie over two legs against Chela Mango, and the Accordion King.
- **Mexico: La Máscara** opens when Colombia is won. Eight matches in Guadalajara, Puebla, Xochimilco and the wrestling arena: piñatas, a tag team, a stranger with a sock on their head, and El Axolote.
- Careers carry on where they are. Only the last match of each chapter has to be won.

## What changed

| Change | Where |
| --- | --- |
| The two chapters, their courts and their rules | `js/chapters/colombia.js`, `mexico.js`, `trip-courts.js`, `trip-rules.js` |
| A told chapter may dress its matches and start one from an earlier result | `js/careerchapters.js`, `js/career.js`, `js/careermatch.js`, `js/road.js` |
| Seven places on the map | `js/careerview.js` |
| All 142 scripts at `?v=43` | `index.html` |

The match statistics server is as it was: nothing to deploy there.

## Evidence

- `node tools/verify.js` on the chapters together with v42: **182 of 183 in 1580 seconds.** The one that failed, `buenosaires-matchcheck`, saw Big Moo off the pitch for a moment. Run again four times, it passed four times.
- That one is older than this release. Players who overlap are pushed apart after the edge of the pitch has been applied (`js/game.js`, `d < 22`), so in a pile on the line somebody can stand up to about 12 pixels outside until the edge is applied again. Forced on purpose, v42 does it as often as this version. Left as it is.
- Real pages: the seven courts, the career screens, the map and the Passport at 1280×720; a career screen, the map and a match at the size of a phone.
- **Not tried:** a real phone, Safari, and people.

## Going back

As in [release v41](release-v41.md#going-back), with `aa169a5` as the version to go back to, and `?v=44`. A career that is already in Colombia or Mexico has not been tried in v42.
