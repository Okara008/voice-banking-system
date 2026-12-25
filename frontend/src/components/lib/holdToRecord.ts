import { useRef, useState } from "react";
import { Alert, Platform } from "react-native";
import {
	AudioQuality,
	IOSOutputFormat,
	RecordingOptions,
	requestRecordingPermissionsAsync,
	setAudioModeAsync,
	useAudioRecorder,
} from "expo-audio";
import { File } from "expo-file-system";

// Gemini accepts WAV and AAC (not m4a/mp4), so record one of those on each platform.
// 16 kHz mono is plenty for speech and keeps uploads small.
const RECORDING_OPTIONS: RecordingOptions = {
	extension: Platform.OS === "ios" ? ".wav" : ".aac",
	sampleRate: 16000,
	numberOfChannels: 1,
	bitRate: 64000,
	android: {
		extension: ".aac",
		outputFormat: "aac_adts",
		audioEncoder: "aac",
	},
	ios: {
		extension: ".wav",
		outputFormat: IOSOutputFormat.LINEARPCM,
		audioQuality: AudioQuality.MAX,
		linearPCMBitDepth: 16,
		linearPCMIsBigEndian: false,
		linearPCMIsFloat: false,
	},
	web: {
		mimeType: "audio/webm",
		bitsPerSecond: 64000,
	},
};

export const RECORDING_MIME = Platform.OS === "ios" ? "audio/wav" : "audio/aac";

// Shorter taps than this are treated as "not held"
const MIN_HOLD_MS = 600;

export type RecordingResult =
	| { kind: "audio"; base64: string }
	| { kind: "empty" }
	| { kind: "error"; message: string };

// Records while the button is held. When it is let go, onRecorded gets the audio
// (base64), or "empty" if the button was not held long enough, or "error".
export function useHoldToRecord(
	onRecorded: (result: RecordingResult) => Promise<void> | void,
) {
	const recorder = useAudioRecorder(RECORDING_OPTIONS);
	const [recording, setRecording] = useState(false);
	// Refs, not state: press and release can fire before a re-render
	const fingerDown = useRef(false);
	const isRecording = useRef(false);
	const pressedAt = useRef(0);
	const callback = useRef(onRecorded);
	callback.current = onRecorded;

	const press = async () => {
		if (fingerDown.current) return;
		fingerDown.current = true;
		try {
			const perm = await requestRecordingPermissionsAsync();
			if (!perm.granted) {
				fingerDown.current = false;
				Alert.alert(
					"Microphone off",
					"Allow microphone access in your phone settings to use voice.",
				);
				return;
			}
			await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
			await recorder.prepareToRecordAsync();

			// The finger lifted while we were preparing: nothing was recorded
			if (!fingerDown.current) {
				await callback.current({ kind: "empty" });
				return;
			}
			recorder.record();
			isRecording.current = true;
			pressedAt.current = Date.now();
			setRecording(true);
		} catch (err) {
			fingerDown.current = false;
			const message = err instanceof Error ? err.message : "";
			await callback.current({ kind: "error", message });
		}
	};

	const release = async () => {
		fingerDown.current = false;
		if (!isRecording.current) return;
		isRecording.current = false;
		setRecording(false);
		const heldMs = Date.now() - pressedAt.current;

		try {
			await recorder.stop();
			await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
			const uri = recorder.uri;
			if (!uri || heldMs < MIN_HOLD_MS) {
				await callback.current({ kind: "empty" });
				return;
			}
			const base64 = await new File(uri).base64();
			if (!base64) {
				await callback.current({ kind: "empty" });
				return;
			}
			await callback.current({ kind: "audio", base64 });
		} catch (err) {
			const message = err instanceof Error ? err.message : "";
			await callback.current({ kind: "error", message });
		}
	};

	return { recording, press, release };
}
