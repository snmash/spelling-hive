# Spelling Hive

A spelling game for an early reader. He hears a word, taps honeycomb letters to spell it, and fills the hive with honey. It works offline once installed and keeps his progress on the device.

- 29 levels, from short-vowel words (cat, pig) to vowel teams and r-controlled vowels (rain, bird, cloud)
- 736 words, each spoken at normal speed, slowly, and in two short sentences
- 16 short rule lessons from the queen bee (c or k, -ck, twin letters, magic e, ai/ay and so on)
- No reading needed: every screen has a speaker button that repeats what to do

## 1. Where it lives

The game is served by GitHub Pages from this repository:

**https://snmash.github.io/spelling-hive/**

## 2. Put it on the iPad (or iPhone)

1. Open that address in **Safari** on the iPad.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Close Safari and open the game from the new **Spelling Hive** icon. Always play from that icon.
4. Stay on wifi for the first minute so it can store everything for offline use.

Why the icon matters: Safari can clear the saved data of ordinary web pages that go unvisited for a week. Apps added to the Home Screen are exempt. The Home Screen app also keeps its own separate progress, so anything played in the Safari tab first does not carry over.

## 3. The first session

- He taps the big yellow button. The first time, a short placement game (3 to 21 words) finds his level. It stops as soon as a group of three words gets hard.
- After that, each tap on the yellow button is one session of 8 words (you can change this).
- The speaker says the word again. The turtle says it slowly. The speech bubble uses it in a sentence. The speaker with a question mark repeats the instructions.
- He spells one letter at a time; letter pairs such as sh or ee appear as pairs only in the lessons.
- Finishing a session earns one bubble game (pop the bubbles that match the queen bee's letter). It can be switched off in Settings.

## 4. The grown-ups' area

On the hive screen, **press and hold the gear** (top right) for about a second and a half.

- **Progress**: level, words known by heart, words that needed another try and what he typed instead, common mix-ups.
- **Words**: add your own words; a list of any voice clips worth a listen.
- **Voice**: record letter sounds and re-record any word in your own voice.
- **Settings**: session length, spelling-bee rounds on or off, working level, backup, reset.
- **How it works**: the rules the game follows.

### Letter sounds (worth five minutes)

Out of the box, placing a letter makes a soft pop. The game can say each letter's sound instead, and a human voice is far better at this than a computer. In **Voice**, record the 41 sounds once (say the pure sound, "mmm" not "muh"), then set **Letter sounds** to **My recordings**. Recordings stay on the device.

### Backup

Progress lives only on the device. In **Settings**, tap **Show backup code**, then **Copy**, and paste it into Notes or an email to yourself. To restore, paste the code back and tap **Restore from this code**.

## 5. Checking the voice

Each word clip was checked by a speech recogniser, but nobody has listened to all of them. Two easy ways to audit:

- The files `audio/L01.mp3` to `audio/L29.mp3` are ordinary MP3s. Each plays every word of one level back to back (normal, then slow). `audio/X01.mp3` to `audio/X29.mp3` do the same for the sentences.
- In the grown-ups' area, **Words** lists the few clips the automatic check was unsure about, with buttons to hear and re-record them.

## 6. Updating the game later

On the repository page choose **Add file**, then **Upload files**, drag in the changed files and click **Commit changes**. The iPad picks up the new version the next time it is opened with a connection; it may take two launches. Progress is kept.

## What is in this folder

| Item | What it is |
|---|---|
| `index.html`, `css/`, `js/` | The game |
| `js/data.js` | Levels, words and lessons |
| `audio/` | Voice clips, packed per level and per lesson |
| `fonts/` | Andika, a typeface designed for early readers (SIL Open Font License) |
| `icons/`, `manifest.webmanifest`, `sw.js` | Home Screen icon and offline support |
| `source/` | How the game was made: curriculum, voice renderer, tests. Not needed to play |

Voice: Kokoro-82M (Apache 2.0). No accounts, no tracking, no network calls after the first load.
