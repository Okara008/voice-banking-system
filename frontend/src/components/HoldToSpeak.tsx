import { Text, View } from "react-native";
import { Btn, usePalette } from "./ui";
import { useVoiceCommand } from "./lib/voiceCommand";

// Hold the button, say a command, let go. The reply is spoken and shown below.
export function HoldToSpeak({ className = "" }: { className?: string }) {
	const p = usePalette();
	const { phase, transcript, reply, press, release } = useVoiceCommand();

	const label =
		phase === "listening"
			? "Listening… let go to send"
			: phase === "thinking"
				? "Working on it…"
				: "Hold to speak a command";

	return (
		<View className={className}>
			<Btn
				label={label}
				icon="microphone"
				variant="speak"
				onPressIn={press}
				onPressOut={release}
				loading={phase === "thinking"}
			/>
			{reply ? (
				<View
					accessibilityLiveRegion="polite"
					className={`mt-3 rounded-2xl border-2 px-4 py-3 ${
						p.dark ? "border-[#40551D] bg-[#151B12]" : "border-line bg-surface"
					}`}
				>
					{transcript ? (
						<Text className="font-outfit text-[13px] leading-[18px] text-muted dark:text-muted-d">
							You said: {transcript}
						</Text>
					) : null}
					<Text className="mt-1 font-outfit-md text-[15px] leading-[21px] text-ink dark:text-ink-d">
						{reply}
					</Text>
				</View>
			) : null}
		</View>
	);
}
