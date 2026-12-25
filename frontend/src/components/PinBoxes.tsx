import { useRef } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

export function PinBoxes({
  value,
  onChange,
  masked = false,
  length = 6,
  whiteOnDark = false,
}: {
  value: string;
  onChange: (v: string) => void;
  masked?: boolean;
  length?: number;
  whiteOnDark?: boolean;
}) {
  const ref = useRef<TextInput>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} className="flex-row justify-between">
      {Array.from({ length }).map((_, i) => (
        <View
          key={i}
          className={`h-[55px] w-[50px] items-center justify-center rounded-xl border-2 border-line bg-surface ${whiteOnDark ? 'dark:border-primary-d dark:bg-white' : 'dark:border-line-d dark:bg-surface-d'}`}
        >
          <Text className={`font-outfit-b text-[22px] ${whiteOnDark ? 'text-ink dark:text-[#E8EEDD]' : 'text-ink dark:text-ink-d'}`}>
            {value[i] ? (masked ? '•' : value[i]) : ''}
          </Text>
        </View>
      ))}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        maxLength={length}
        caretHidden
        className="absolute h-full w-full opacity-0"
      />
    </Pressable>
  );
}
