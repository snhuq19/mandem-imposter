# Mandem Imposter

A pass-and-play party game for one phone and 3+ players. Everyone gets the secret word except the imposter. Give clues, find the liar.

## How to play

1. Add everyone's names, pick your word packs and a mode, then hit **Start game**.
2. Pass the phone around. Each person taps their mugshot card to flip it, checks their word, then taps **Pass to next**. The last person taps **Start**.
3. **Interrogation:** the game shows who goes first. Go round clockwise, each saying one clue word. Go as many rounds as you like, then decide who's sus.
4. Tap **Reveal imposter** to see who it was and what the word was.

## Modes

- **Classic:** the imposter knows they're the imposter. They get a hint (a related word, the category, or nothing) and have to bluff.
- **Similar word:** the imposter gets a close but different word (Pizza vs Burger) and doesn't know they're the imposter.

## Word packs

🔥 Mandem, Food, Drinks, Fast Food & Restaurants, Places, Countries & Cities, Animals, Jobs, Everyday Objects, Sports, Hobbies & Activities, Video Games, Brands, Vehicles. Tick **Random** for all of them.

- **Mandem pack:** starter words live in `mandem.js`. Words added in the app are saved on that phone. Use **Share or import a list** to copy them to someone else's phone.
- **Custom words:** type one-off words on the setup screen, one per line: `word / similar word / hint` (the last two are optional).

## Running it

No build step. Open `index.html`, or use the GitHub Pages link for this repo.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Screens |
| `style.css` | Look and animations |
| `app.js` | Game logic |
| `words.js` | Standard packs: `[word, similar word, hint]` |
| `mandem.js` | Mandem starter pack |
| `PLAN.md` | Design decisions |
