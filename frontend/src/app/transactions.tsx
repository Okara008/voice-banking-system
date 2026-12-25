import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { BottomNav } from '../components/BottomNav';
import { HelpSheet } from '../components/HelpSheet';
import { HoldToSpeak } from '../components/HoldToSpeak';
import { TransactionsSkeleton } from '../components/skeletons';
import { Screen, usePalette } from '../components/ui';
import { supabase } from '@/components/lib/supabase';

type Transaction = {
  id: number;
  amount: number;
  date: string;
  sortDate: number;
  direction: 'in' | 'out';
  status: 'Success' | 'Failed' | 'Pending';
  name: string;
  bank: string;
  accountNumber: string;
};
const HELP_STEPS = [
  'See the money you sent and received, newest first.',
  'Tap Date, Type or Amount to sort the list.',
  'Tap a transfer you sent to see its details.',
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const naira = (value: number) =>
  `₦${value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// "2026-11-14T09:41:00.123456+00:00" -> "14 Nov 2026, 09:41" (phone's local time)
function formatDate(iso: string) {
  const d = new Date(iso.replace(/(\.\d{3})\d+/, '$1'));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Transactions() {
  const p = usePalette();
  const router = useRouter();
  const [helpOpen, setHelpOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'Date' | 'Type' | 'Amount'>('Date');
  const [ascending, setAscending] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const load = useCallback(async () => {
    setLoaded(false);
    setErrorMessage('');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) {
      router.replace('/(auth)/login' as never);
      return;
    }

    const { data, error } = await supabase.rpc('get_my_transactions');
    if (error) {
      setErrorMessage('Could not load your transactions.');
      setLoaded(true);
      return;
    }

    setTransactions(
      (data ?? []).map((row: any): Transaction => ({
        id: row.transaction_id,
        amount: Number(row.amount),
        date: formatDate(row.created_at),
        sortDate: new Date(String(row.created_at).replace(/(\.\d{3})\d+/, '$1')).getTime(),
        direction: row.direction === 'out' ? 'out' : 'in',
        status: row.status === 'success' ? 'Success' : row.status === 'failed' ? 'Failed' : 'Pending',
        name: row.counterparty_name || 'Account holder',
        bank: row.counterparty_bank || '',
        accountNumber: row.counterparty_account || '',
      })),
    );
    setLoaded(true);
  }, [router]);

  // Reload every time the screen comes into view, so a new transfer shows up
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const items = useMemo(() => [...transactions].sort((a, b) => {
    if (sortBy === 'Date') return (a.sortDate - b.sortDate) * (ascending ? 1 : -1);
    if (sortBy === 'Type') return a.direction.localeCompare(b.direction) * (ascending ? 1 : -1);
    return (a.amount - b.amount) * (ascending ? 1 : -1);
  }), [transactions, sortBy, ascending]);

  if (!loaded) return <TransactionsSkeleton />;

  // Only money the user sent opens a result screen
  const openItem = (item: Transaction) => {
    if (item.direction !== 'out') return;
    if (item.status === 'Success') {
      router.push({
        pathname: '/transfer-successful',
        params: { recipient: item.name, amount: String(item.amount), transactionId: String(item.id), date: item.date },
      } as never);
    } else if (item.status === 'Failed') {
      router.push({
        pathname: '/transfer-failed',
        params: {
          recipient: item.name,
          accountNumber: item.accountNumber,
          bank: item.bank,
          amount: String(item.amount),
        },
      } as never);
    }
  };

  const badgeStyle = {
    Success: { bg: p.dark ? 'bg-[#263818]' : 'bg-[#E7F1CF]', text: p.dark ? 'text-[#9BCB3C]' : 'text-[#416B08]' },
    Failed: { bg: p.dark ? 'bg-[#432421]' : 'bg-[#FDE9E7]', text: p.dark ? 'text-[#FB7970]' : 'text-[#B42318]' },
    Pending: { bg: p.dark ? 'bg-[#2B3024]' : 'bg-[#EEF0E8]', text: p.dark ? 'text-[#C0C8B4]' : 'text-[#5C6652]' },
  } as const;

  return (
    <Screen bottom={0} footer={<BottomNav active="transactions" />}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 4 }}>
      <View className="mt-2 flex-row items-center">
        <Text numberOfLines={1} className="flex-1 font-outfit-b text-[22px] leading-[28px] text-ink dark:text-[#F2F5EB]">Transaction History</Text>
        <Pressable onPress={() => setHelpOpen(true)} accessibilityRole="button" accessibilityLabel="Help" className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface dark:border-primary-d dark:bg-surface-d">
          <MaterialCommunityIcons name="help-circle-outline" size={26} color={p.dark ? '#E8EEDD' : p.ink} />
        </Pressable>
      </View>

      <View className="mt-5 flex-row gap-3">
        {(['Date', 'Type', 'Amount'] as const).map((label) => (
          <Pressable key={label} onPress={() => {
            if (sortBy === label) setAscending(!ascending);
            else { setSortBy(label); setAscending(false); }
          }} accessibilityRole="button" accessibilityState={{ selected: sortBy === label }} className="h-12 flex-1 flex-row items-center justify-center rounded-full border-2 border-line bg-surface dark:border-primary-d dark:bg-transparent">
            <Text className={`font-outfit-md text-[15px] ${p.dark ? 'text-[#E8EEDD]' : 'text-ink'}`}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View className="mt-4">
        {!loaded ? (
          <View className="mt-10 items-center">
            <ActivityIndicator color={p.primary} />
          </View>
        ) : errorMessage ? (
          <View className="mt-6 items-center">
            <Text className="font-outfit text-[14px] text-red-500">{errorMessage}</Text>
            <Pressable onPress={load} accessibilityRole="button" className="mt-3 min-h-11 items-center justify-center px-4">
              <Text className={`font-outfit-sb text-[15px] ${p.dark ? 'text-[#F2F5EB]' : 'text-ink'}`}>Try again</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <Text className="mt-10 text-center font-outfit text-[15px] text-muted dark:text-[#AAB69A]">No transactions yet.</Text>
        ) : (
          items.map((item) => {
            const incoming = item.direction === 'in';
            const badge = badgeStyle[item.status];
            const tappable = !incoming && item.status !== 'Pending';
            return (
              <Pressable key={item.id} onPress={() => openItem(item)} disabled={!tappable} accessibilityRole={tappable ? 'button' : undefined} accessibilityLabel={`${incoming ? 'Received' : 'Sent'} ${naira(item.amount)} ${incoming ? 'from' : 'to'} ${item.name}, ${item.status.toLowerCase()}`} className={`mb-2.5 h-[78px] flex-row items-center rounded-2xl border-2 px-4 active:opacity-80 ${p.dark ? 'border-[#40551D] bg-[#151B12]' : 'border-line bg-surface'}`}>
                <View className={`h-11 w-11 items-center justify-center rounded-full ${incoming ? (p.dark ? 'bg-[#29391C]' : 'bg-[#E7F1CF]') : (p.dark ? 'bg-[#3C2421]' : 'bg-[#FDE9E7]')}`}>
                  <MaterialCommunityIcons name={incoming ? 'arrow-bottom-left' : 'arrow-top-right'} size={22} color={incoming ? (p.dark ? '#9BCB3C' : '#416B08') : (p.dark ? '#FB7970' : '#C52218')} />
                </View>
                <View className="ml-3 flex-1">
                  <Text className={`font-outfit-b text-[16px] leading-[21px] ${p.dark ? 'text-[#F0F3E8]' : 'text-ink'}`}>{naira(item.amount)}</Text>
                  <Text numberOfLines={1} className={`mt-0.5 font-outfit text-[13px] leading-[18px] ${p.dark ? 'text-[#AAB69A]' : 'text-muted'}`}>{item.name} · {item.date}</Text>
                </View>
                <View className={`rounded-full px-3 py-1 ${badge.bg}`}>
                  <Text className={`font-outfit-md text-[12px] ${badge.text}`}>{item.status}</Text>
                </View>
              </Pressable>
            );
          })
        )}
      </View>

      <View className="flex-1" />
      <HoldToSpeak className="mb-3 mt-5" />
      </ScrollView>
      <HelpSheet visible={helpOpen} onClose={() => setHelpOpen(false)} title="Your transaction history" steps={HELP_STEPS} />
    </Screen>
  );
}
