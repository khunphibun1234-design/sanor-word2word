# SWW-STEP02 · Pronunciation Audit (British English)

## 1. Verification status (read first)

| Question | Answer |
|---|---|
| Was a pronunciation dictionary consulted? | **No.** |
| Why not? | On 2026-12-19 a fetch of the Cambridge Dictionary and Oxford Learner's Dictionaries pages for all ten words failed with DNS `ENOTFOUND`: the hosts are not in this build environment's network allowlist. |
| Status of every IPA value | `PENDING EXTERNAL VERIFICATION` (stored in each vocabulary-master record and tested by CNT-014). |
| Was any audio heard? | **No.** The app's audio is the browser's Web Speech API (en-GB voice when available). Tests use a fake speech engine that records what was *invoked* (text, language, rate). No one listened to the output. |
| Recorded audio files | None exist. The manifest keys are ready (`w01-menu` … and `w01-menu-example` …). |
| External cross-check (STEP 02.1) | The independent reviewer (ChatGPT, SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries and found it **broadly consistent**. This is an **AI-assisted dictionary cross-check only**, recorded in each record's `externalCrossCheck`. It is not a human verification, this build environment still could not reach the dictionaries, and no device audio was heard. The status stays `PENDING EXTERNAL VERIFICATION` (CNT-074). |
| W03 noodles | The headword the reviewer checked was "noodle". The plural ending /z/ in /ˈnuː.dəlz/ is the developer's notation and needs its own check. |
| W04 water, W07 order | Non-rhotic: no final /r/ before a pause. Linking /r/ before a vowel is explained in the teacher notes: “water is” /ˈwɔː.tər ɪz/, “order a drink” /ˈɔː.dər ə/. |

The values below are the developer's proposal for Standard Southern British English (non-rhotic). They must be checked
against a dictionary by a person before they are used as a reference.

## 2. Proposed values

| ID | Word | Proposed IPA | Spelling syllables (card) | Phonetic syllables | Stress | Notes for the checker |
|---|---|---|---|---|---|---|
| W01 | menu | /ˈmen.juː/ | men·u | ˈmen.juː | 1st | Spelling split "men·u" ≠ phonetic split; the card shows reading support only. |
| W02 | rice | /raɪs/ | rice | raɪs | — | Thai learners may add a final vowel; final /s/. |
| W03 | noodles | /ˈnuː.dəlz/ | noo·dles | ˈnuː.dəlz | 1st | Syllabic /l/ is also possible: /ˈnuː.dl̩z/. Final /z/. |
| W04 | water | /ˈwɔː.tə/ | wa·ter | ˈwɔː.tə | 1st | Non-rhotic; linking /r/ before a vowel. /t/ may be glottalised in casual speech. |
| W05 | chicken | /ˈtʃɪk.ɪn/ | chick·en | ˈtʃɪk.ɪn | 1st | /tʃ/ (not /ʃ/), a common Thai-learner substitution. |
| W06 | spicy | /ˈspaɪ.si/ | spi·cy | ˈspaɪ.si | 1st | Initial cluster /sp/; avoid an inserted vowel. |
| W07 | order | /ˈɔː.də/ | or·der | ˈɔː.də | 1st | Non-rhotic. |
| W08 | price | /praɪs/ | price | praɪs | — | Cluster /pr/; final /s/. |
| W09 | change | /tʃeɪndʒ/ | change | tʃeɪndʒ | — | Final /ndʒ/. |
| W10 | enough | /ɪˈnʌf/ | e·nough | ɪ.ˈnʌf | 2nd | Weak first syllable; final /f/ (spelled "gh"). |

Orthographic syllables (on the card) and phonetic syllables are stored separately in the master (`syllables` and
`phoneticSyllables`). The card's stress index equals `primaryStress` (CNT-013).

## 3. Future recorded audio assets (not produced; no paid service; no student voices)

20 files: one word clip and one example clip per word, British English speaker, adult, neutral pace:
`audio/map01/w01-menu.mp3`, `audio/map01/w01-menu-example.mp3`, … `audio/map01/w10-enough-example.mp3`.
The example clips must read the **Core** example exactly as on the card.

## 4. Checker task

For each row: confirm or correct the IPA, the syllable division and the stress against a named dictionary edition,
record the source and date, then set `verificationStatus: 'VERIFIED'` and update `referenceSource` in
`vocabularyMaster.ts`. Do not set VERIFIED without a real source.
