import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen, usePalette } from "../components/ui";
import { downloadTransferReceipt } from "@/components/lib/transferReceipt";
import { useEffect } from "react";
import {
	speakWithSettings,
	stopSpeaking,
} from "@/components/lib/voiceSettings";

const naira = (value: number) =>
	`₦${value.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function TransferFailed() {
	const router = useRouter();
	const p = usePalette();
	// Sent by the confirm screen when transfer_money refused the transfer,
	// or by the transaction history screen (from = "history") for an old one
	const params = useLocalSearchParams<{
		reason?: string;
		recipient?: string;
		accountNumber?: string;
		bank?: string;
		amount?: string;
		from?: string;
		date?: string;
	}>();
	const amount = Number(params.amount);
	const hasDetails = amount > 0 && !!params.accountNumber;
	const fromHistory = params.from === "history";
	const saveReceipt = async () => {
		try {
			await downloadTransferReceipt({
				status: "Failed",
				recipient: params.recipient,
				accountNumber: params.accountNumber,
				bank: params.bank,
				amount,
				date: params.date,
				reason: fromHistory ? undefined : params.reason,
			});
		} catch {
			Alert.alert("Receipt unavailable", "We could not download the receipt. Please try again.");
		}
	};

	// Just failed: show the reason. Opened from history: describe the old transfer.
	const message = fromHistory
		? `Your transfer of ${naira(amount)} to ${params.recipient || "this account"}${params.date ? ` on ${params.date}` : ""} did not go through.`
		: params.reason ||
			"Your transfer could not be completed. Please try again.";
	const spoken = fromHistory
		? `Transfer failed. Your transfer of ${amount.toLocaleString("en-NG")} naira to ${params.recipient || "this account"}${params.date ? ` on ${params.date}` : ""} did not go through.`
		: `Transfer failed. ${message}`;

	const tryAgain = () => {
		stopSpeaking();
		if (!hasDetails) {
			router.replace("/send-money" as never);
			return;
		}
		// Go back to the confirm screen with the same recipient and amount
		router.replace({
			pathname: "/confirm-transfer",
			params: {
				recipient: params.recipient ?? "",
				accountNumber: params.accountNumber ?? "",
				bank: params.bank ?? "",
				amount: String(amount),
			},
		} as never);
	};

	useEffect(() => {
		void speakWithSettings(spoken);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	return (
		<Screen bottom={20}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1 }}
			>
				<View className="flex-1 px-1">
					<View className="items-center pt-[170px]">
						<View className="h-[120px] w-[120px] items-center justify-center rounded-full bg-[#FDE9E7]">
							<MaterialCommunityIcons
								name="close"
								size={58}
								color="#C52218"
							/>
						</View>

						<Text className="mt-7 text-center font-outfit-b text-[28px] leading-[34px] text-ink dark:text-[#F2F5EB]">
							Transfer failed
						</Text>
						<Text className="mt-3 max-w-[300px] text-center font-outfit text-[16px] leading-[23px] text-muted dark:text-[#AAB69A]">
							{message}
						</Text>
						{!fromHistory && hasDetails && !!params.recipient && (
							<Text className="mt-3 max-w-[300px] text-center font-outfit text-[14px] leading-[20px] text-muted dark:text-[#AAB69A]">
								{`${naira(amount)} to ${params.recipient} could not be sent.`}
							</Text>
						)}
					</View>

					<View className="flex-1" />
					{hasDetails && (
						<Pressable
							onPress={saveReceipt}
							accessibilityRole="button"
							className="mb-3 h-[54px] w-full flex-row items-center justify-center rounded-full border-2 border-line bg-surface active:opacity-80 dark:border-primary-d dark:bg-surface-d"
						>
							<MaterialCommunityIcons name="download-outline" size={20} color={p.dark ? "#E8EEDD" : p.ink} style={{ marginRight: 8 }} />
							<Text className="font-outfit-sb text-[16px] text-ink dark:text-[#F2F5EB]">Download receipt</Text>
						</Pressable>
					)}
					<Pressable
						onPress={tryAgain}
						accessibilityRole="button"
						className="h-[58px] w-full items-center justify-center rounded-full bg-primary active:opacity-80 dark:bg-primary-d"
					>
						<Text className="font-outfit-sb text-[17px] text-white dark:text-[#17210F]">
							Try again
						</Text>
					</Pressable>

					<Pressable
						onPress={() => {
							stopSpeaking();
							if (fromHistory) router.back();
							else router.replace("/home");
						}}
						accessibilityRole="button"
						className="mt-3 min-h-11 items-center justify-center px-4"
					>
						<Text
							className="font-outfit-sb text-[15px]"
							style={{ color: p.dark ? "#F2F5EB" : "#17210F" }}
						>
							{fromHistory
								? "Back to transactions"
								: "Back to Home"}
						</Text>
					</Pressable>
				</View>
			</ScrollView>
		</Screen>
	);
}
