import { Platform, Share } from "react-native";

export type TransferReceipt = {
	status: "Successful" | "Failed";
	recipient?: string;
	accountNumber?: string;
	bank?: string;
	amount: number;
	transactionId?: string;
	date?: string;
	reason?: string;
};

export async function downloadTransferReceipt(receipt: TransferReceipt) {
	const date = receipt.date || new Date().toLocaleString("en-NG");
	const lines = [
		"VOICEBANK TRANSFER RECEIPT",
		"==========================",
		`Status: ${receipt.status}`,
		`Date: ${date}`,
		`Recipient: ${receipt.recipient || "Not provided"}`,
		receipt.accountNumber ? `Account number: ${receipt.accountNumber}` : "",
		receipt.bank ? `Bank: ${receipt.bank}` : "",
		`Amount: NGN ${receipt.amount.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
		receipt.transactionId ? `Transaction ID: ${receipt.transactionId}` : "",
		receipt.reason ? `Reason: ${receipt.reason}` : "",
	].filter(Boolean);
	const content = lines.join("\n");
	const filename = `voicebank-${receipt.status.toLowerCase()}-receipt-${Date.now()}.txt`;

	if (Platform.OS === "web") {
		const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = filename;
		link.click();
		URL.revokeObjectURL(url);
		return;
	}

	// Native share sheets let the user save the receipt to Files or another app.
	await Share.share({ title: "Transfer receipt", message: content });
}
