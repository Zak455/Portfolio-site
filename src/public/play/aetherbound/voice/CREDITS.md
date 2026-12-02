# Aetherbound voice

Narration (voice/*.mp3): Zak's Voicebox voice profile "Male - Your Personal Storyteller" (local Qwen3-TTS), generated 2026-11-25, one sentence per take. 64 kbps mono.

## Chapter films (c2_*, c2p2_*, c3_* to c6_*, ep_*)

Generated 2026-12-01 with Voicebox (local Qwen3-TTS), one line per take, normalised to -17 LUFS / -1.5 dBTP, 64 kbps mono MP3. Durations in seconds are in `durations.json`.

- Narration and Kayden: "Male - Your Personal Storyteller"
- Mira (stand-in): "Narrator Woman 1"
- Garrick: "Male Voice 2"
- Sable: "Female - Sinister Creepy Voice"

## In-game dialogue (removed 2026-12-02)

Zak removed the dialogue voices on 2026-12-02; in-game dialogue is text only. The notes below are kept for history.

### Former in-game dialogue (d_*.mp3)

Generated 2026-12-01 with Voicebox (local Qwen3-TTS), same mastering as the films. Each file is named `d_` + the first 8 hex chars of the SHA-1 of the exact UTF-8 line text; `dialogue.json` maps line text to file name. Ledger/system lines are not voiced.

- Kayden (speech and thoughts): "Male - Your Personal Storyteller"
- Garrick: "Male Voice 2"
- Sable: "Female - Sinister Creepy Voice"
- Mira (stand-in): "Narrator Woman 1"
- Elowen: "Female Calm Narrator"
- Mara Solis: "Narrator Woman 2"
- Old Hesk: "Male Voice 4"
- Bren the Miller, refugee: "Male Voice 1"
- Tomas Lind, Bram: "Male Voice 5"
- Nadia Okafor: Voicebox preset "CV Serena"

## Emotion re-record (2026-12-02)

All dialogue and film lines were re-recorded with Voicebox's Chatterbox engine,
using the same cloned voices and scripts tuned for emotion (pauses for quiet or
grieving lines, emphasis for shouted ones). Each line's emotion and direction is
in `tools/aetherbound-voice/lines-emotion.json`. Nadia (CV Serena) was given
spoken emotion instructions. Three lines (d_27b6b69e, d_22990218, ep_04)
were recorded one sentence at a time and joined, because Chatterbox
dropped or repeated words on the full lines.
