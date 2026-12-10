import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BaseModalContent,
  Input,
  SheetModal,
} from '../design-system/components';
import { useAuth } from '../providers/AuthContext';
import { useSync } from '../providers/SyncProvider';
import { useThemeColors } from '../providers/ThemeProvider';
import { aiService, type ListQuestionTurn } from '../services/aiService';
import { getApiErrorMessage } from '../services/apiError';

const MAX_QUESTION_LENGTH = 500;
const MAX_HISTORY_TURNS = 10;

type Turn = ListQuestionTurn & { id: number };

function ListAskAIContent({
  listId,
  listTitle,
  token,
  onClose,
}: {
  listId: string;
  listTitle: string;
  token: string;
  onClose: () => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async () => {
    const text = question.trim();
    if (!text || asking) return;
    setAsking(true);
    setError(null);
    try {
      const answer = await aiService.askList(
        listId,
        text,
        turns
          .slice(-MAX_HISTORY_TURNS)
          .map((turn) => ({ question: turn.question, answer: turn.answer })),
        token
      );
      setTurns((current) => [
        ...current,
        { id: current.length, question: text, answer },
      ]);
      setQuestion('');
    } catch (err) {
      setError(getApiErrorMessage(err, "Couldn't get an answer. Try again."));
    } finally {
      setAsking(false);
    }
  };

  return (
    <BaseModalContent
      title="Ask AI"
      emoji="✨"
      onClose={onClose}
      closeText="Close"
      submitText="Ask"
      onSubmit={() => void ask()}
      isLoading={asking}
    >
      <Input
        accessibilityLabel="Question"
        placeholder="Ask about this list"
        value={question}
        onChangeText={setQuestion}
        maxLength={MAX_QUESTION_LENGTH}
        showCount
        multiline
        autoFocus
        editable={!asking}
        submitBehavior="submit"
        returnKeyType="send"
        onSubmitEditing={() => void ask()}
      />
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body-small text-ink-muted dark:text-ink-muted-dark mb-2"
        >
          {error}
        </Text>
      ) : null}
      {turns.length === 0 ? (
        <Text className="text-body-small text-ink-muted dark:text-ink-muted-dark">
          Ask anything about “{listTitle}”. Answers use its ranked items and
          wishlist.
        </Text>
      ) : (
        <View className="flex-col-reverse gap-4">
          {turns.map((turn) => (
            <View key={turn.id} className="gap-1">
              <Text className="text-body-small font-semibold text-ink-muted dark:text-ink-muted-dark">
                {turn.question}
              </Text>
              <Text
                selectable
                className="text-prose-large text-ink dark:text-ink-dark"
              >
                {turn.answer}
              </Text>
            </View>
          ))}
        </View>
      )}
    </BaseModalContent>
  );
}

export function ListAskAI({
  listId,
  listTitle,
  disabled,
  onVisibilityChange,
}: {
  listId: string;
  listTitle: string;
  disabled: boolean;
  onVisibilityChange: (open: boolean) => void;
}) {
  const colors = useThemeColors();
  const { token } = useAuth();
  const { isOffline } = useSync();
  const [open, setOpen] = useState(false);
  const blocked = disabled || isOffline || !token;

  const openSheet = () => {
    if (blocked) return;
    onVisibilityChange(true);
    setOpen(true);
  };
  const close = () => {
    onVisibilityChange(false);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ask AI"
        accessibilityState={{ disabled: blocked }}
        disabled={blocked}
        onPress={openSheet}
        style={({ pressed }) =>
          pressed && !blocked ? { opacity: 0.7 } : undefined
        }
        className="w-11 h-11 items-center justify-center shrink-0"
      >
        <Ionicons
          name="sparkles-outline"
          size={24}
          color={colors['ink-muted']}
          accessible={false}
          style={{ opacity: blocked ? 0.4 : 1 }}
        />
      </Pressable>
      <SheetModal
        visible={open}
        accessibilityLabel="Ask AI"
        onRequestClose={close}
      >
        {open && token ? (
          <ListAskAIContent
            listId={listId}
            listTitle={listTitle}
            token={token}
            onClose={close}
          />
        ) : null}
      </SheetModal>
    </>
  );
}
