import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { IconName, usePalette } from './ui';

type Tab = 'home' | 'transactions' | 'transfer' | 'bank' | 'profile';

const TABS: { key: Tab; label: string; icon: IconName; route?: string }[] = [
  { key: 'home', label: 'Home', icon: 'home', route: '/home' },
  { key: 'transactions', label: 'Transactions', icon: 'clock-outline', route: '/transactions' },
  { key: 'transfer', label: 'Transfer', icon: 'bank-transfer', route: '/send-money' },
  { key: 'profile', label: 'Profile', icon: 'account-circle-outline', route: '/account' },
];

export function BottomNav({ active }: { active: Tab }) {
  const p = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-row justify-around rounded-t-3xl bg-nav px-3 pt-3.5 dark:bg-nav-d"
      style={{ minHeight: 80, paddingBottom: Math.max(insets.bottom, 10) }}
    >
      {TABS.map((t) => {
        const on = t.key === active;
        const color = on ? p.primary : p.inactive;
        return (
          <Pressable
            key={t.key}
            onPress={() => t.route && router.push(t.route as never)}
            className="w-[70px] items-center"
          >
            <MaterialCommunityIcons name={t.icon} size={24} color={color} />
            <Text
              className={`mt-1.5 text-[12px] ${on ? 'font-outfit-md' : 'font-outfit'}`}
              style={{ color }}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
