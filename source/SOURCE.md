# How Spelling Hive was made

You do not need anything in this folder to run the game. It is here so the game can be changed later.

- `content.py`: the curriculum (levels, words, pictures, lessons, spoken lines). Run it to write `content.json`.
- `sentences.txt`: two short context sentences for every word, one line per word as `word|sentence one|sentence two`. `content.py` reads it and refuses to build if a word is missing or a sentence does not contain its word.
- `render.py`, `ttslib.py`: render every voice clip with the Kokoro-82M voice, cut each word out of a carrier sentence, check it with two speech recognisers, and make the slow version by time-stretching. Sentences are rendered whole and checked for the target word. Results are in `voice-check-results.jsonl`.
- `pack.py`: packs the clips into `audio/*.mp3`, writes `js/data.js`, `js/audio-index.js` and `sw.js`.
- `sim.js`, `t_unit.js`: learning-engine simulation and unit tests (Node).
- `t_flow.py`, `t_misc.py`, `t_long.py`, `t_shots.py`: browser tests (Playwright + Chrome) against a local copy.
- `icon.html`, `icons.py`: draw the Home Screen icon.

To add or change words: edit `content.py` and add the word's two sentences to `sentences.txt`, render the new clips (`render.py content.json <clips folder>`; add `--only sentences` to render just the sentences), run `pack.py <clips folder>`, upload the changed files.
