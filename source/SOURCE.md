# How Spelling Hive was made

You do not need anything in this folder to run the game. It is here so the game can be changed later.

- `content.py`: the curriculum (levels, words, pictures, lessons, spoken lines). Run it to write `content.json`.
- `render.py`, `ttslib.py`: render every voice clip with the Kokoro-82M voice, cut each word out of a carrier sentence, check it with two speech recognisers, and make the slow version by time-stretching. Results are in `voice-check-results.jsonl`.
- `pack.py`: packs the clips into `audio/*.mp3`, writes `js/data.js`, `js/audio-index.js` and `sw.js`.
- `sim.js`, `t_unit.js`: learning-engine simulation and unit tests (Node).
- `t_flow.py`, `t_misc.py`, `t_long.py`, `t_shots.py`: browser tests (Playwright + Chrome) against a local copy.
- `icon.html`, `icons.py`: draw the Home Screen icon.

To add or change words: edit `content.py`, render the new clips, run `pack.py`, upload the changed files.
