import { useEffect } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen, usePalette } from "../components/ui";
import { downloadTransferReceipt } from "@/components/lib/transferReceipt";
import {
	speakWithSettings,
	stopSpeaking,
} from "@/components/lib/voiceSettings";

const naira = (value: number) =>
	`₦${value.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function TransferSuccessful() {
	const router = useRouter();
	const p = usePalette();
	// Sent by the confirm screen after transfer_money succeeded
	const params = useLocalSearchParams<{
		recipient?: string;
		amount?: string;
		transactionId?: string;
		// Set when opened from Transaction History: the date the transfer was made
		date?: string;
	}>();
	const amount = Number(params.amount);
	const hasDetails = amount > 0 && !!params.recipient;
	const fromHistory = !!params.date;
	const doneSentence = fromHistory
		? `You transferred ${naira(amount)} to ${params.recipient} on ${params.date}.`
		: `${naira(amount)} has been sent to ${params.recipient}.`;
	const saveReceipt = async () => {
		try {
			await downloadTransferReceipt({
				status: "Successful",
				recipient: params.recipient,
				amount,
				transactionId: params.transactionId,
			});
		} catch {
			Alert.alert("Receipt unavailable", "We could not download the receipt. Please try again.");
		}
	};

	// Opened without a transfer (for example by typing the route): go home
	useEffect(() => {
		if (!hasDetails) router.replace("/home" as never);
	}, [hasDetails, router]);

	useEffect(() => {
		if (hasDetails) {
			void speakWithSettings(
				fromHistory
					? `You transferred ${amount.toLocaleString("en-NG")} naira to ${params.recipient} on ${params.date}.`
					: `Transfer successful. ${amount.toLocaleString("en-NG")} naira has been sent to ${params.recipient}.`,
			);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [hasDetails]);

	if (!hasDetails) return null;

	return (
		<Screen bottom={20}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1 }}
			>
				<View className="flex-1 px-1">
					<View className="items-center pt-[170px]">
						<View
							className={`h-[120px] w-[120px] items-center justify-center rounded-full ${p.dark ? "bg-[#1D2D0A]" : "bg-[#9BCB3C]"}`}
						>
							<MaterialCommunityIcons
								name="check"
								size={64}
								color={p.dark ? "#9BCB3C" : "#A8D754"}
							/>
						</View>

						<Text className="mt-7 text-center font-outfit-b text-[28px] leading-[34px] text-ink dark:text-[#F2F5EB]">
							Transfer successful
						</Text>
						<Text className="mt-3 max-w-[310px] text-center font-outfit text-[16px] leading-[23px] text-muted dark:text-[#C9DDA0]">
							{doneSentence}
						</Text>
					</View>

					<View className="flex-1" />
					<Pressable
						onPress={saveReceipt}
						accessibilityRole="button"
						className="mb-3 h-[54px] w-full flex-row items-center justify-center rounded-full border-2 border-line bg-surface active:opacity-80 dark:border-primary-d dark:bg-surface-d"
					>
						<MaterialCommunityIcons name="download-outline" size={20} color={p.dark ? "#E8EEDD" : p.ink} style={{ marginRight: 8 }} />
						<Text className="font-outfit-sb text-[16px] text-ink dark:text-[#F2F5EB]">Download receipt</Text>
					</Pressable>
					<Pressable
						onPress={() => {
							stopSpeaking();
							router.replace("/home");
						}}
						accessibilityRole="button"
						className="h-[58px] w-full items-center justify-center rounded-full bg-[#9BCB3C] active:opacity-80"
					>
						<Text className="font-outfit-sb text-[17px] text-[#17210F]">
							Back to Home
						</Text>
					</Pressable>

					<Pressable
						onPress={() => {
							stopSpeaking();
							router.replace("/transactions");
						}}
						accessibilityRole="button"
						className="mt-3 min-h-11 items-center justify-center px-4"
					>
						<Text
							className="font-outfit-sb text-[15px]"
							style={{ color: p.dark ? "#F2F5EB" : "#17210F" }}
						>
							View transaction
						</Text>
					</Pressable>
				</View>
			</ScrollView>
		</Screen>
	);
}
