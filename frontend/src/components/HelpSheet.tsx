import { useEffect } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import * as Speech from 'expo-speech';
import { Btn } from './ui';

export function HelpSheet({
  visible,
  onClose,
  title,
  steps,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  steps: string[];
}) {
  // Stop reading when the sheet closes (or the page is left while it is open)
useEffect(() => {
  if (!visible) return;
  return () => {
    void Speech.stop();
  };
}, [visible]);
  
  // "Listen to instructions" reads whatever title and steps this page passed in
  const listen = () => {
    Speech.stop();
    const spoken = `${title}. ${steps.map((s, i) => `Step ${i + 1}. ${s}`).join(' ')}`;
    Speech.speak(spoken, { language: 'en-GB' });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        className="flex-1 justify-end"
        style={{ backgroundColor: 'rgba(23,33,15,0.45)' }}
        onPress={onClose}
      >
        <Pressable
          onPress={() => {}}
          className="rounded-t-[28px] bg-surface px-[22px] pb-11 pt-3 dark:bg-nav-d"
        >
          <View className="h-[5px] w-[60px] self-center rounded-full bg-line dark:bg-[#2C4707]" />
          <Text className="mt-[22px] font-outfit-b text-[22px] text-ink dark:text-ink-d">
            {title}
          </Text>
          <View className="mt-4">
            {steps.map((s, i) => (
              <Text
                key={s}
                className="mb-[15px] font-outfit text-[16px] leading-[22px] text-ink dark:text-muted-d"
              >
                {i + 1}. {s}
              </Text>
            ))}
          </View>
          <Btn label="Listen to instructions" icon="volume-medium" onPress={listen} className="mt-[19px] h-[60px]" />
          <Btn label="Close" variant="outlinePill" onPress={onClose} className="mt-3" />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
