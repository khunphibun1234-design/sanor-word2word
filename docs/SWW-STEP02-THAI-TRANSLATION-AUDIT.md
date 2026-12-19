# SWW-STEP02 · Thai Translation Audit

**Status: developer draft (AI-assisted). Not validated by a human Thai–English reviewer.** Every Thai string in
learning content is listed for manual language review.

Inventory: 183 strings contain Thai after STEP 02 (132 before; the 51 new ones are the vocabulary master and its
30 example translations plus supporting expressions).

## 1. Principles applied

1. Thai is support text: it helps understanding and is never assessed.
2. Meaning first, natural Thai second, no word-for-word translation ("นี่เงินทอนของคุณ" → "นี่เงินทอนครับ/ค่ะ").
3. Polite particles: example sentences addressed to another person end with **ครับ/ค่ะ** for statements and
   **ครับ/คะ** for questions (ค่ะ falls, คะ rises in questions). Self-talk ("ฉันมีเงินพอไหม") has no particle.
4. Inclusive wording: both particles are shown together; the vendor is "แม่ค้า/พ่อค้า" (T01, kept from the earlier
   audit) or a neutral role word in new text ("คนขาย" not introduced, to keep the UI consistent).
5. Thai meanings name the **target sense** used in Map 01.

## 2. Changes (details in the Content Change Log)

| Item | Before | After | Type |
|---|---|---|---|
| W03 meaning | ก๋วยเตี๋ยว/เส้น | เส้นก๋วยเตี๋ยวหรืออาหารประเภทเส้น | Sense too narrow / slash form |
| W04 meaning | น้ำ | น้ำดื่ม | Sense (น้ำ = any water/liquid) |
| W05 meaning | ไก่ | เนื้อไก่ | Sense (meat, not the animal) |
| W10 meaning | เพียงพอ | พอ, เพียงพอ | Register (พอ is everyday) |
| W01–W10 example Thai | see log C02–C25 | owner §9 translations | Particles, naturalness |
| B01 situation | สั่งข้าวไก่อย่างสุภาพ | สั่งไก่กับข้าวอย่างสุภาพ | Ambiguity (dish name) |
| B02 situation | ขอน้ำ | ขอน้ำอย่างสุภาพ | Follows English |
| B06 situation | ไม่อยากกินเผ็ด… | กินเผ็ดไม่ได้… | Meaning mismatch (cannot vs do not want) |
| cd0 | ฉันขออาหาร… คู่สนทนา… | ฉันสั่งอาหาร… คู่ของฉัน… | Follows new English |
| cd3 | ฉันถามให้ชัดเจน… | ฉันขอให้อีกฝ่ายพูดซ้ำหรืออธิบายให้ชัดขึ้น… | Meaning of "ask for clarification" |

## 3. Reviewed and kept

| Item | Thai | Note |
|---|---|---|
| W01 meaning | รายการอาหาร | Correct; the example uses the loanword เมนู, which is also correct. |
| W07 meaning | สั่งอาหาร | Fits the target sense (verb). |
| W08, W09 meanings | ราคา, เงินทอน | Correct. |
| Turn goals T01–T13 | e.g. "ทักทายแม่ค้า/พ่อค้า", "คิดเงินทอน แล้วทอนให้ลูกค้า" | Clear instructions; no particles needed. |
| Partner labels | เพื่อนร่วมชั้น, ผู้ปกครอง, เพื่อนหรือคนที่ไว้ใจ, รุ่นน้อง ม.1, รุ่นพี่ ม.3–6 | Neutral, inclusive. |
| Promise line | เรียนรู้คำศัพท์ → สร้างประโยค → ทำภารกิจ → นำไปพูดในชีวิตจริง | Branding; not changed (out of scope). |

## 4. Questions for the human reviewer

1. W03: is "เส้นก๋วยเตี๋ยวหรืออาหารประเภทเส้น" too long for the word-to-meaning option buttons? (It fits on the six
   test viewports; readability is a judgement.)
2. W10 "พอ, เพียงพอ": comma or slash style preferred?
3. Example Thai with "ครับ/ค่ะ" vs "ครับ/คะ": confirm each question uses คะ.
4. "เงิน 50 บาทพอไหม" (W10 alternative): natural for M2 learners?
5. Supporting expression S03 "ขอโทษครับ/ค่ะ ฟังไม่ทัน": natural, or "ขอโทษ ไม่ได้ยิน" better?
