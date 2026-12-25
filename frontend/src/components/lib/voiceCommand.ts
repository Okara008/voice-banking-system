import { useState } from "react";
import { useRouter } from "expo-router";
import { supabase } from "@/components/lib/supabase";
import { callGemini } from "@/components/lib/gemini";
import {
	RECORDING_MIME,
	RecordingResult,
	useHoldToRecord,
} from "@/components/lib/holdToRecord";
import {
	NOT_UNDERSTOOD,
	speakWithSettings,
	stopSpeaking,
} from "@/components/lib/voiceSettings";

const SYSTEM_PROMPT = [
	"You are VOICEBANK, a voice assistant for a bank app. The user speaks English.",
	"You receive audio. First write the exact transcript as a plain text part, then continue.",
	"Use the functions for balances, transaction history and transfers. Never invent balances, transactions or account numbers.",
	"If a transfer is missing an amount or an account number, ask one short question instead of calling transfer_money.",
	"After transfer_money returns awaiting_user_confirmation, tell the user to confirm the details on screen. Never say the money was sent.",
	"If a request is not about banking, say you can only help with banking requests.",
	'Keep replies under 30 words, plain text, easy to read aloud. Write amounts like "2,000 naira".',
].join("\n");

const TOOLS = [
	{
		functionDeclarations: [
			{
				name: "check_balance",
				description: "Get the current balance of the user's account.",
			},
			{
				name: "get_transaction_history",
				description: "Get the most recent transactions of the user.",
				parameters: {
					type: "OBJECT",
					properties: {
						limit: {
							type: "INTEGER",
							description: "How many transactions, 1 to 20. Default 5.",
						},
					},
				},
			},
			{
				name: "transfer_money",
				description:
					"Prepare a transfer in naira. This does NOT send money; the user confirms it on screen. Only call when the amount and account number are both known.",
				parameters: {
					type: "OBJECT",
					properties: {
						amount: { type: "NUMBER", description: "Amount in naira." },
						account_number: {
							type: "STRING",
							description: "Recipient account number, 10 to 12 digits.",
						},
						recipient_name: {
							type: "STRING",
							description: "Recipient name, if the user said one.",
						},
					},
					required: ["amount", "account_number"],
				},
			},
		],
	},
];

export type VoicePhase = "idle" | "listening" | "thinking";

// A transfer the user still has to confirm with their PIN on the confirm screen
type PendingTransfer = {
	accountNumber: string;
	recipient: string;
	bank: string;
	amount: number;
};

type VoiceResult = {
	transcript: string | null;
	reply: string;
	pending: PendingTransfer | null;
};

// The three functions Gemini can call. They read or write Supabase directly.
async function runFunction(
	name: string,
	args: any,
	setPending: (p: PendingTransfer) => void,
): Promise<object> {
	try {
		if (name === "check_balance") {
			const { data: auth } = await supabase.auth.getUser();
			if (!auth?.user) return { error: "Not signed in" };
			const { data, error } = await supabase
				.from("accounts")
				.select("balance")
				.eq("user_id", auth.user.id)
				.order("account_id", { ascending: true })
				.limit(1)
				.maybeSingle();
			if (error || !data) return { error: "Could not load balance" };
			return { balance: Number(data.balance), currency: "NGN" };
		}

		if (name === "get_transaction_history") {
			const limit = Math.max(1, Math.min(20, Number(args?.limit ?? 5)));
			const { data, error } = await supabase.rpc("get_my_transactions");
			if (error) return { error: "Could not load transactions" };
			const transactions = (data ?? []).slice(0, limit).map((row: any) => ({
				date: String(row.created_at).slice(0, 10),
				description: row.counterparty_name || "Account holder",
				direction: row.direction === "out" ? "sent" : "received",
				amount: Number(row.amount),
				status: row.status,
			}));
			return { transactions };
		}

		if (name === "transfer_money") {
			const amount = Number(args?.amount ?? 0);
			const account = String(args?.account_number ?? "").replace(/\D/g, "");
			const missing: string[] = [];
			if (!(amount > 0)) missing.push("amount");
			if (!/^\d{10,12}$/.test(account)) missing.push("account_number");
			if (missing.length) return { status: "missing", missing };

			const { data, error } = await supabase.rpc("lookup_account", {
				p_account_number: account,
			});
			const row = Array.isArray(data) ? data[0] : null;
			if (error || !row) return { status: "account_not_found" };
			if (row.is_own) return { status: "own_account" };

			setPending({
				accountNumber: account,
				recipient: row.account_name || args?.recipient_name || "Account holder",
				bank: row.bank_name,
				amount,
			});
			return { status: "awaiting_user_confirmation" };
		}

		return { error: "Unknown function" };
	} catch {
		return { error: "Something went wrong" };
	}
}

// Sends the recording to Gemini, runs any functions it asks for, and returns the reply.
async function processAudio(audio: string, mimeType: string): Promise<VoiceResult> {
	let pending: PendingTransfer | null = null;
	const setPending = (p: PendingTransfer) => {
		pending = p;
	};

	const contents: any[] = [
		{
			role: "user",
			parts: [
				{ inlineData: { mimeType, data: audio } },
				{ text: "Transcribe this request and handle it." },
			],
		},
	];

	let transcript: string | null = null;
	let reply = "";

	// Gemini answers, we run any functions it asks for, and repeat (at most 4 times)
	for (let turn = 0; turn < 4; turn++) {
		const response = await callGemini({
			systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
			contents,
			tools: TOOLS,
		});

		const content = response?.candidates?.[0]?.content;
		if (!content) throw new Error("No response from Gemini");
		contents.push(content);

		const texts: string[] = [];
		const calls: { name: string; args: any }[] = [];
		for (const part of content.parts ?? []) {
			if (typeof part.text === "string") texts.push(part.text);
			if (part.functionCall) calls.push(part.functionCall);
		}

		// The first text of the first reply is the transcript (see the system prompt).
		// Only split it off when there is a function call or more text, so a
		// one-line answer is not mistaken for a transcript.
		if (turn === 0 && (calls.length > 0 || texts.length > 1)) {
			transcript = texts.shift()?.trim() ?? null;
		}

		if (calls.length === 0) {
			reply = texts.join(" ").trim();
			break;
		}

		const responses = [];
		for (const call of calls) {
			const result = await runFunction(call.name, call.args, setPending);
			responses.push({
				functionResponse: { name: call.name, response: result },
			});
		}
		contents.push({ role: "user", parts: responses });
	}

	return { transcript, reply, pending };
}

const HOLD_HINT = "Please hold the button while speaking your command.";

// Hold the button to speak a command. The audio goes to Gemini, the reply is spoken.
export function useVoiceCommand() {
	const router = useRouter();
	const [busy, setBusy] = useState(false);
	const [transcript, setTranscript] = useState<string | null>(null);
	const [reply, setReply] = useState("");

	const say = (text: string) => {
		setReply(text);
		void speakWithSettings(text);
	};

	const handle = async (result: RecordingResult) => {
		setBusy(true);
		try {
			if (result.kind === "empty") {
				say(HOLD_HINT);
				return;
			}
			if (result.kind === "error") {
				say("I could not use the microphone. Please try again.");
				return;
			}

			const processed = await processAudio(result.base64, RECORDING_MIME);
			setTranscript(processed.transcript);

			if (processed.pending) {
				// The confirm screen reads the details out and asks for the PIN.
				// Voice never moves money by itself.
				setReply(processed.reply);
				router.push({
					pathname: "/confirm-transfer",
					params: {
						accountNumber: processed.pending.accountNumber,
						recipient: processed.pending.recipient,
						bank: processed.pending.bank,
						amount: String(processed.pending.amount),
					},
				} as never);
			} else {
				say(processed.reply || NOT_UNDERSTOOD);
			}
		} catch (err) {
			const detail = err instanceof Error ? err.message : "";
			say(`I could not process that. ${detail}`.trim());
		} finally {
			setBusy(false);
		}
	};

	const { recording, press, release } = useHoldToRecord(handle);

	const startHold = () => {
		stopSpeaking();
		setTranscript(null);
		setReply("");
		return press();
	};

	const phase: VoicePhase = recording ? "listening" : busy ? "thinking" : "idle";

	return { phase, transcript, reply, press: startHold, release };
}
