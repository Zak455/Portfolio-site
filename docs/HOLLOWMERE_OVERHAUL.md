# Hollowmere Full-Game Writing & Voice Overhaul

Branch: `hollowmere-overhaul`  
Primary file: `src/public/play/hollowmere/index.html`  
Voice directory: `src/public/play/hollowmere/voice/`

## Locked Creative Pillars
- **Tone:** Stark British folk-horror tragedy (M.R. James meets True Detective S1 and Broadchurch). Sparse, unsentimental forensic realism where ordinary human cruelty rubs raw against folklore. Dry dark humor only when earned by a character.
- **The Layered Conspiracy ("The Seven"):**
  - On **23 December 1998**, seven adults gathered at St. Brigid's Home for *Lantern Night*.
  - **The Outer Ring** (Cordelia Marsh, TV producer Margot Kestle, Ines Calloway, Dr. Lionel Crane) genuinely believed they were staging a cruel, ratings-chasing folk-horror Christmas broadcast to frighten orphans for the cameras, then panicked and covered up 8-year-old Ivy Ashdown's drowning as an accident.
  - **The Inner Circle** (Prof. Ambrose Vane, St. Brigid's warden Gideon Marlowe, Dr. Edwin Sallow) used the broadcast as cover for the **1891 Hollowmere Society's 11th rite** (seven lanterns, seven masks, one child).
  - Even **Silas Ashdown (Elliot Quill)** only uncovers the surface conspiracy until the epilogue reveals the **1891 Minute Book** locked inside the Occult Crimes Unit's own restricted cage.
- **The Human Triangle:**
  - **The Detective (You):** Grounded first-person observational voice across case notes, Black Archive choices, and low-sanity inner thoughts.
  - **Elliot Quill (Silas Ashdown):** Warm, soft-spoken, quietly indispensable Black Archive folklorist you grow to trust across interactive between-chapter Archive scenes before the left-handed tells, missing fingertip, and growing dread converge.
  - **Commander Hale:** Protective and blindsided. Quietly rescued 12-year-old Silas in Jan 1999 and placed him in the Black Archive under a new name, making his betrayal heartbreaking and the Minute Book hidden in her own Unit's cage terrifying.
- **Supernatural Dial:** 90% forensic realism, 10% uncanny restraint (C1's "Look up" whisper, Ivy's 4-bar lullaby under every staged monster, sanity-warped notes, the lone locked-car vanish in Ch 5) earning one ghost moment on the ice in the True Ending (`Come Home`).

## 7-Chapter Lineup
- **Case 01:** *The Solstice Vigil* (`c1`) - Hollowmere Manor (Prof. Ambrose Vane).
- **Case 02, Ch 1/6:** *The Keening* (`f1`) - HMP Blackwater (Dr. Lionel Crane). Quill in disguise slips out before arrest.
- **Case 02, Ch 2/6:** *Three Times in the Glass* (`f5`) - The Old Vestry (Margot Kestle). Quill blackmails/uses a guilt-wrecked production insider.
- **Case 02, Ch 3/6:** *The Weeping Woman* (`f4`) - Lowmoor Reservoir (Ines Calloway). Killer escapes into fog leaving child-sized prints + OCU-stamped page.
- **Case 02, Ch 4/6:** *Black Dog* (`f7`) - Dunsmere Sea Wall (Warden Gideon Marlowe). Exposes the 1891 Society secret + witness describes Quill's injured left hand -> chills in Black Archive.
- **Case 02, Ch 5/6:** *The Reaper's Hour* (`f9`) - St. Jude's Hospice (Dr. Edwin Sallow). Unmask & cuff Quill himself beside Hale; lone uncanny vanish in locked patrol car.
- **Case 02, Ch 6/6:** *Lantern Night* (`f10`) - St. Brigid's Millpond (Silas Ashdown & Cordelia Marsh). 5/5 Lantern Seals unlock True Ending (`Come Home`).

## Execution Checklist
- [x] **Phase 1: Architecture & Interactive Core**
  - [x] Create `hollowmere-overhaul` branch
  - [x] Document Story Bible & checklist (`docs/HOLLOWMERE_OVERHAUL.md`)
  - [x] Generalize `CinDirector` (`buildOpeningShots`) across all 7 chapters
  - [x] Build interactive Black Archive Interlude (`BA`) + `BLACK_ARCHIVE_SCENES`
  - [x] Restructure `xi`, `f2`, `BF`, `XF`, `qF`, `y2`, `zF` (`hm-progress-v3`) to 6 chapters & 5 seals
  - [x] Build & syntax verification + Phase 1 commit
- [x] **Phase 2: Full 7-Chapter Script Rewrite**
  - [x] Case 01 seeding + Black Archive `post-c1` & all 7 `BLACK_ARCHIVE_SCENES`
  - [x] Case 02 Ch 1 (`f1`) & Ch 2 (`f5`) & Ch 3 (`f4`)
  - [x] Case 02 Ch 4 (`f7`) & Ch 5 (`f9`) & Ch 6 (`f10`)
  - [x] Build & full continuity check + Phase 2 commit
- [x] **Phase 3: Full Voicebox Production & Audio QA**
  - Case 01 edited line re-recorded (`marsh-p-recorder`, `CV Serena`, expressive terror/shock).
  - [x] Cast Elliot Quill (`CV Aiden` across Archive, `gray`/`ashby`/`hythe`/`hollis` disguises, and `f10` Finale), Commander Hale (`Female Calm Narrator`), Narrator (`Male Voice 3`), Cordelia Marsh Finale (`CV Serena`), emotional Case 02 suspects (`CV Ryan` for `tully`/`lowe`; `CV Vivian` for `saffron`/`priya`), and distinct `qwen` 1.7B voices for `rusk`, `dennis`, `rafael`, `ffion`, `mags`, `thorley`, `julian2`.
  - [x] Generated all 270 Phase 3 voice clips (129 `qwen` 1.7B + 141 `qwen_custom_voice` 1.7B, 44.1 kHz mono 64 kbps MP3 with `highpass=f=65`, EBU R128 `-16 LUFS` loudnorm, 60 ms lead / 180 ms trailing pads, third-person stage directions stripped to spoken dialogue only).
  - [x] Wired all voice keys (`voiced: !0`, `openVoices`, `BLACK_ARCHIVE_SCENES` `voice`/`replyVoice`, `BF.beats` `voice`/`replyVoice`, `iI(a)` finale guard, `F0` Finale preloader, and unpreloaded `loadVoice`/`Audio` fallbacks in `BA` & `f2`), verified 323/323 referenced keys present + spot-listened Audio QA (re-cut `hollis-crack.mp3` for consistent male register).
  - [x] Syntax check (`vm.Script`), zero-long-dash verification, and `npm.cmd run build` passed on `hollowmere-overhaul` (pending user confirmation to merge into `main`).
