# VoiceBank Voice Technology

This document explains how voice input (Speech-to-Text + AI intent handling) and voice output (Text-to-Speech) work in **VoiceBank**.

---

## 1. Text-to-Speech (TTS)

**Files:**
- `frontend/src/components/lib/voiceSettings.ts`
- `frontend/src/components/lib/voice.ts`
- `frontend/src/components/HelpSheet.tsx`

### How It Works
- **Saved Preferences:** `loadVoiceSettings()` queries the signed-in user's `voice_speed` (default `50`) and `voice_volume` (default `70`) from the Supabase `users` table. If no user is signed in (e.g., on the login screen), it falls back to the defaults.
- **Scaling:**
  - `rateFromSpeed(speed)` maps `0–100` to `0.5x–1.5x` (`0.5 + speed / 100`).
  - `volumeFromLevel(volume)` maps `0–100` to `0.0–1.0` (`volume / 100`).
- **Playback (`speakWithSettings`):** Increments a `speakToken`, calls `Speech.stop()` to interrupt any active speech, and speaks the text in `en-GB` using `expo-speech`.
- **Where It Is Used:** Help sheets (`HelpSheet.tsx`), FAQ answers (`account.tsx`), transfer confirmation details (`confirm-transfer.tsx`), and transfer outcome screens (`transfer-successful.tsx`, `transfer-failed.tsx`).

---

## 2. Voice Commands (Speech-to-Text + Gemini AI)

**Files:**
- `frontend/src/components/HoldToSpeak.tsx`
- `frontend/src/components/lib/voiceCommand.ts`
- `node-backend/handlers.js` (`voiceService`)

### End-to-End Flow
1. **Audio Recording (`expo-audio`):**
   - `HoldToSpeak` and `voiceCommand.ts` use `useAudioRecorder` to record **16 kHz mono** audio:
     - **iOS:** `.wav` (`audio/wav`, Linear PCM)
     - **Android:** `.aac` (`audio/aac`, AAC ADTS)
     - **Web:** `.webm` (`audio/webm`)
2. **Transcription & Intent Recognition (`gemini-3.5-flash-lite`):**
   - The base64-encoded audio (or text) is sent to **Gemini (`gemini-3.5-flash-lite`)**—either directly from `voiceCommand.ts` or via the backend `POST /voice_service` endpoint.
   - Gemini transcribes the user's English speech and decides whether to call a banking tool.
3. **Banking Tool / Function Calling:**
   - `check_balance` — Fetches the user's current account balance.
   - `get_transaction_history` — Fetches recent transactions (`limit`: 1–20, default `5`).
   - `transfer_money` — Prepares a transfer (`amount`, `account_number`, optional `recipient_name`) and returns `awaiting_user_confirmation`. **No money is sent automatically**; the user must confirm the details on screen with their PIN.
4. **Spoken Reply:**
   - Gemini returns a concise, plain-text reply (under 30 words, with amounts formatted for speech like `"2,000 naira"`), which is read aloud via `speakWithSettings()`.
