import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NotificationToast } from '../../providers/NotificationProvider';
import { useListHue } from '../../providers/ThemeProvider';
import { Button } from './Button';
import { Emoji } from './Emoji';
import { KeyboardDoneContext } from './Input';

const CARD_SHADOW = {
  shadowColor: 'black',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.15,
  shadowRadius: 12,
  elevation: 8,
};

const REVEAL_MARGIN = 12;

function revealFocusedInput(
  scroll: ScrollViewInstance | null,
  scrollOffset: number
) {
  const input = TextInput.State.currentlyFocusedInput();
  if (!scroll || !input) return;
  scroll.measureInWindow((_x, top, _width, height) => {
    input.measureInWindow((_inputX, inputTop, _inputWidth, inputHeight) => {
      const overflow = inputTop + inputHeight + REVEAL_MARGIN - (top + height);
      if (overflow > 0) scroll.scrollTo({ y: scrollOffset + overflow });
    });
  });
}

interface BaseModalContentProps {
  title: string;
  children: React.ReactNode;
  isLoading?: boolean;
  submitText?: string;
  closeText?: string;
  onClose: () => void;
  onSubmit?: () => void;
  footer?: React.ReactNode;
  emoji?: string;
  scrollable?: boolean;
  onTitlePress?: () => void;
  titleHint?: string;
  onEmojiPress?: () => void;
  emojiLabel?: string;
}

export const BaseModalContent: React.FC<BaseModalContentProps> = ({
  title,
  children,
  isLoading = false,
  submitText = 'Submit',
  closeText = 'Cancel',
  onClose,
  onSubmit,
  footer,
  emoji,
  scrollable = true,
  onTitlePress,
  titleHint,
  onEmojiPress,
  emojiLabel,
}) => {
  const safeAreaInsets = useSafeAreaInsets();
  const hue = useListHue();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollOffset = useRef(0);
  const [keyboardDone, setKeyboardDone] = useState(false);

  useEffect(() => {
    const reveal = () =>
      revealFocusedInput(scrollRef.current, scrollOffset.current);
    if (keyboardDone) reveal();
    const subscription = Keyboard.addListener('keyboardDidShow', reveal);
    return () => subscription.remove();
  }, [keyboardDone]);

  const content = (
    <View
      className="w-full flex-1 min-h-0 p-4 bg-surface dark:bg-surface-dark"
      style={CARD_SHADOW}
    >
      <View
        accessible={false}
        pointerEvents="none"
        style={hue.washStyle}
        className="absolute top-0 left-0 right-0 h-40"
      />
      <View className="flex-row items-center gap-2 shrink-0 mb-4">
        {emoji && onEmojiPress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={emojiLabel}
            accessibilityHint="Opens the emoji picker"
            hitSlop={10}
            onPress={onEmojiPress}
            style={({ pressed }) => (pressed ? { opacity: 0.7 } : undefined)}
          >
            <Emoji symbol={emoji} size={24} />
          </Pressable>
        ) : emoji ? (
          <Emoji symbol={emoji} size={24} />
        ) : null}
        <Pressable
          accessibilityRole="header"
          accessibilityHint={onTitlePress ? titleHint : undefined}
          onPress={onTitlePress}
          className="flex-1 min-h-11 justify-center"
          style={({ pressed }) =>
            pressed && onTitlePress ? { opacity: 0.7 } : undefined
          }
        >
          <Text className="text-title-large text-ink dark:text-ink-dark text-left">
            {title}
          </Text>
        </Pressable>
      </View>
      {scrollable ? (
        <ScrollView
          ref={scrollRef}
          className="flex-1 min-h-0 -m-1"
          contentContainerClassName="grow p-1"
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={(event) => {
            scrollOffset.current = event.nativeEvent.contentOffset.y;
          }}
        >
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1 min-h-0">{children}</View>
      )}
      {keyboardDone ? (
        <Button
          title="Done"
          accessibilityLabel="Hide keyboard"
          variant="text"
          size="small"
          onPress={Keyboard.dismiss}
          className="self-end shrink-0"
        />
      ) : null}
      <NotificationToast variant="inline" />
      <View
        className="shrink-0 mt-4"
        style={{ paddingBottom: safeAreaInsets.bottom }}
      >
        {footer !== undefined ? (
          footer
        ) : (
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Button
              title={closeText}
              variant="text"
              onPress={onClose}
              disabled={isLoading}
              className="min-w-20 max-w-full shrink"
            />
            {onSubmit ? (
              <Button
                title={submitText}
                size="large"
                onPress={onSubmit}
                loading={isLoading}
                className="min-w-[100px] max-w-full shrink"
              />
            ) : null}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <KeyboardDoneContext.Provider value={setKeyboardDone}>
      <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
        <View className="flex-1" style={{ paddingTop: safeAreaInsets.top }}>
          <KeyboardAvoidingView
            behavior="padding"
            keyboardVerticalOffset={-safeAreaInsets.bottom}
            className="flex-1 w-full items-center justify-end"
          >
            <TouchableWithoutFeedback accessible={false}>
              {content}
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardDoneContext.Provider>
  );
};
