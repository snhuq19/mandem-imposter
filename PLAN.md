# Mandem Imposter: design plan

## Basics
- One phone, passed around. 3+ players.
- Plain HTML/CSS/JS, no build step. Hosted on GitHub Pages.
- No sound or vibration. No timer.
- Game state is saved on the phone, so closing or switching away resumes exactly where you left off.

## Setup screen
- Logo: police lineup of four mugshots (one red with a "?") over "MANDEM IMPOSTER".
- Players: add/remove, remembered between games.
- Word packs: multi-select dropdown. Mandem first, Random (all packs) at the bottom.
- Words per category: 1–25 (default 25). Each normal pack puts at most that many words in the deck. Mandem and custom words put in all of theirs.
- Mode: Classic or Similar word.
- Imposters: 1–3, always fewer than half the players.
- Imposter hint (Classic only): related hint, category, or none. Words with no related hint fall back to the category.
- Custom words: one per line, `word / similar word / hint`.

## Word packs
- Mandem (custom), Food, Drinks, Fast Food & Restaurants, Places, Countries & Cities, Animals, Jobs, Everyday Objects, Sports, Hobbies & Activities, Video Games, Brands, Vehicles.
- Each word has a similar word (for Similar word mode) and a related hint (for Classic).
- Mandem pack: encrypted in the repo (`mandem.js`). A password pop-up on open unlocks it; Skip plays without it. Several passwords can unlock it, case-insensitive. Passwords and plain words are never committed.
- Mandem or custom words with no similar word use another word from the same pack.
- Deck: words are drawn at random and nothing repeats (Mandem included) until the whole deck is played. Then it reshuffles, with different words from each normal pack where possible. Changing packs, the limit or custom words starts a fresh deck.

## Card pass
- Card back: mugshot (height lines, silhouette, name plate with the player's name).
- Tap to flip. Tap again to hide.
- Regular player face: dark diamond design with the word and category.
- Imposter face (Classic): purple-to-red gradient, "You are the IMPOSTER", the hint, and any fellow imposters.
- Similar word mode: the imposter gets the diamond face with their decoy word, so nothing gives them away.
- After flipping, a "Pass to next" button appears under the card. The last player sees "Start".

## Interrogation screen
- Hanging lamp over a table (lamp sways and flickers). "INTERROGATION in progress".
- Shows who goes first (never an imposter), then go round clockwise.
- "Reveal imposter" button at the bottom, with a confirm pop-up.

## Reveal
- Short suspense screen ("The imposter is..."), then the imposter's mugshot with an IMPOSTER stamp slammed on.
- Classic: shows the word and the hint the imposter got.
- Similar word: shows both words side by side.
- Multiple imposters: mugshots side by side.
- Buttons: Next round, Change players or settings.
