import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Pressable,
	ScrollView,
	Text,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { PinBoxes } from "../components/PinBoxes";
import { Screen, usePalette } from "../components/ui";
import { supabase } from "@/components/lib/supabase";
import {
	askFingerprint,
	canUseFingerprint,
	readFingerprintLogin,
} from "@/components/lib/biometric";
import {
	speakWithSettings,
	stopSpeaking,
} from "@/components/lib/voiceSettings";

// Shown to the user. The real fee is charged inside the transfer_money
// function in Supabase, so keep both numbers the same.
const TRANSFER_FEE = 10;

const naira = (value: number) =>
	`₦${value.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type TransferResult = {
	status: string;
	transaction_id?: number;
	attempts_left?: number;
	minutes_left?: number;
};

// Turns a status from transfer_money into a message for the user
function messageFor(result: TransferResult) {
	switch (result.status) {
		case "wrong_pin":
			return `Incorrect PIN. ${result.attempts_left} ${result.attempts_left === 1 ? "attempt" : "attempts"} left.`;
		case "locked":
			return `Too many wrong PIN attempts. Try again in ${result.minutes_left ?? 15} minutes.`;
		case "insufficient_funds":
			return "Insufficient balance for this transfer and the fee.";
		case "receiver_not_found":
			return "We could not find the recipient account.";
		case "self_transfer":
			return "You can’t send money to your own account.";
		case "invalid_amount":
			return "Enter a valid amount.";
		case "no_account":
			return "Link a bank account before sending money.";
		default:
			return "Could not complete the transfer. Please try again.";
	}
}

export default function ConfirmTransfer() {
	const router = useRouter();
	const params = useLocalSearchParams<{
		recipient?: string;
		accountNumber?: string;
		bank?: string;
		amount?: string;
	}>();
	const p = usePalette();
	const [pin, setPin] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [errorMessage, setErrorMessage] = useState("");
	const amount = Number(params.amount);
	const hasDetails = amount > 0 && !!params.accountNumber;

	// No transfer details (opened directly): go back to the start of the flow
	useEffect(() => {
		if (!hasDetails) router.replace("/send-money" as never);
	}, [hasDetails, router]);

	// Read the transfer details out when the screen opens
	useEffect(() => {
		if (!hasDetails) return;
		const digits = (params.accountNumber ?? "").split("").join(" ");
		void speakWithSettings(
			`You are sending ${amount.toLocaleString("en-NG")} naira to ${params.recipient}, ${params.bank}, account number ${digits}. The transfer fee is ${TRANSFER_FEE} naira. Enter your 6 digit PIN to confirm.`,
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [hasDetails]);

	// Read out any error (wrong PIN, connection problem, ...)
	useEffect(() => {
		if (errorMessage) void speakWithSettings(errorMessage);
	}, [errorMessage]);

	if (!hasDetails) return null;

	const summary = [
		["Recipient", params.recipient ?? ""],
		["Account number", params.accountNumber ?? ""],
		["Bank", params.bank ?? ""],
		["Amount", naira(amount)],
		["Transfer fee", naira(TRANSFER_FEE)],
	];

	const confirmTransfer = async (pinValue = pin) => {
		if (submitting) return;
		setErrorMessage("");
		if (!/^\d{6}$/.test(pinValue)) {
			setErrorMessage("Enter your 6-digit transaction PIN.");
			return;
		}

		try {
			setSubmitting(true);
			const { data, error } = await supabase.rpc("transfer_money", {
				p_receiver_account: params.accountNumber,
				p_amount: amount,
				p_pin: pinValue,
			});
			if (error) throw error;

			const result = data as TransferResult;
			if (result?.status === "success") {
				// replace, so "back" can't return here and send the money twice
				router.replace({
					pathname: "/transfer-successful",
					params: {
						transactionId: String(result.transaction_id ?? ""),
						recipient: params.recipient ?? "",
						amount: String(amount),
					},
				} as never);
				return;
			}

			const message = messageFor(result ?? { status: "error" });

			// Wrong PIN: stay here so the user can try the PIN again
			if (result?.status === "wrong_pin") {
				setPin("");
				setErrorMessage(message);
				return;
			}

			// Any other refusal (locked, not enough money, ...): nothing was sent
			router.replace({
				pathname: "/transfer-failed",
				params: {
					reason: message,
					recipient: params.recipient ?? "",
					accountNumber: params.accountNumber ?? "",
					bank: params.bank ?? "",
					amount: String(amount),
				},
			} as never);
		} catch (error) {
			// A network failure can happen after the server has already received the transfer.
			const message =
				error instanceof Error ? error.message : String(error ?? "");
			const networkIssue =
				/network|fetch|connection|offline|timeout|timed out/i.test(
					message,
				);
			setErrorMessage(
				networkIssue
					? "Connection problem. Check your internet, then check Transaction History before trying again. The transfer result may be unknown."
					: "Could not confirm the transfer. Check Transaction History before trying again; the transfer result may be unknown.",
			);
		} finally {
			setSubmitting(false);
		}
	};

	// Fingerprint approves the transfer with the PIN kept on this phone at login.
	// The same PIN check then runs on the server, so nothing else changes.
	const confirmWithFingerprint = async () => {
		if (submitting) return;
		setErrorMessage("");
		if (!(await canUseFingerprint())) {
			setErrorMessage("Add a fingerprint in your phone's settings first, then try again.");
			return;
		}
		const ok = await askFingerprint("Confirm your transfer");
		if (!ok) return;
		const saved = await readFingerprintLogin();
		if (!saved) {
			setErrorMessage("Turn fingerprint off and on again on your profile page.");
			return;
		}
		await confirmTransfer(saved.pin);
	};

	return (
		<Screen bottom={16}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1, paddingBottom: 10 }}
			>
				<View className="mt-2 flex-row items-center">
					<Pressable
						onPress={() => {
							stopSpeaking();
							router.back();
						}}
						accessibilityRole="button"
						accessibilityLabel="Go back"
						className="h-11 w-11 ..."
					>
						<MaterialCommunityIcons
							name="chevron-left"
							size={27}
							color={p.dark ? "#E8EEDD" : p.ink}
						/>
					</Pressable>
					<Text className="ml-3 flex-1 font-outfit-b text-[22px] leading-[28px] text-ink dark:text-[#F2F5EB]">
						Confirm Transfer
					</Text>
					<Pressable
						onPress={() =>
							Alert.alert(
								"Transfer help",
								"Review the recipient and amount, then enter your transaction PIN or use fingerprint approval.",
							)
						}
						accessibilityRole="button"
						accessibilityLabel="Help"
						className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface dark:border-primary-d dark:bg-surface-d"
					>
						<MaterialCommunityIcons
							name="help-circle-outline"
							size={25}
							color={p.dark ? "#E8EEDD" : p.ink}
						/>
					</Pressable>
				</View>

				<View className="mt-5">
					<View className="rounded-[24px] bg-surface px-5 py-4 dark:bg-[#1D2B13]">
						{summary.map(([label, value]) => (
							<View
								key={label}
								className="min-h-[32px] flex-row items-center justify-between"
							>
								<Text className="font-outfit text-[14px] text-muted dark:text-[#C9DDA0]">
									{label}
								</Text>
								<Text className="ml-3 flex-shrink font-outfit-sb text-[15px] text-ink dark:text-white">
									{value}
								</Text>
							</View>
						))}
						<View className="mt-2 min-h-[34px] flex-row items-center justify-between border-t border-line pt-2 dark:border-[#506528]">
							<Text className="font-outfit text-[14px] text-muted dark:text-[#C9DDA0]">
								Total to be debited
							</Text>
							<Text className="ml-3 font-outfit-b text-[18px] text-ink dark:text-white">
								{naira(amount + TRANSFER_FEE)}
							</Text>
						</View>
					</View>

					<Text className="mt-6 text-center font-outfit-sb text-[16px] text-ink dark:text-[#F2F5EB]">
						Enter your transaction PIN
					</Text>
					<View className="mt-4 px-1">
						<PinBoxes
							value={pin}
							onChange={setPin}
							masked
							length={6}
							whiteOnDark
						/>
					</View>
					{!!errorMessage && (
						<Text className="mt-3 text-center font-outfit text-[13px] text-red-500">
							{errorMessage}
						</Text>
					)}
					<View className="mt-5 flex-row gap-3">
						<Pressable
							onPress={confirmWithFingerprint}
							accessibilityRole="button"
							className="h-[52px] flex-1 flex-row items-center justify-center rounded-full border-2 border-line bg-surface dark:border-primary-d dark:bg-surface-d"
						>
							<MaterialCommunityIcons
								name="fingerprint"
								size={22}
								color={p.dark ? "#E8EEDD" : p.ink}
								style={{ marginRight: 8 }}
							/>
							<Text className="font-outfit-md text-[15px] text-ink dark:text-[#E8EEDD]">
								Fingerprint
							</Text>
						</Pressable>
					</View>
					<Pressable
						onPress={() => confirmTransfer()}
						disabled={submitting}
						accessibilityRole="button"
						accessibilityState={{
							busy: submitting,
							disabled: submitting,
						}}
						className="mt-5 h-[58px] flex-row items-center justify-center rounded-full bg-[#9BCB3C] active:opacity-80"
					>
						{submitting && (
							<ActivityIndicator
								size="small"
								color="#17210F"
								style={{ marginRight: 10 }}
							/>
						)}
						<Text className="font-outfit-sb text-[16px] text-[#17210F]">
							Confirm transfer
						</Text>
					</Pressable>
					<Pressable
						onPress={() => {
							stopSpeaking();
							router.back();
						}}
						accessibilityRole="button"
						className="mt-3 h-10 items-center justify-center"
					>
						<Text className="font-outfit-sb text-[14px] text-ink dark:text-[#F2F5EB]">
							Cancel
						</Text>
					</Pressable>
					<Text className="mb-1 mt-5 text-center font-outfit text-[12px] leading-[18px] text-muted dark:text-[#AAB69A]">
						Your PIN or fingerprint approves only this transfer.
					</Text>
				</View>
			</ScrollView>
		</Screen>
	);
}
