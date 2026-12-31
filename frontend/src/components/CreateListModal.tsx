import { Ionicons } from '@expo/vector-icons';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Pressable, Text, type TextInputInstance, View } from 'react-native';
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from '../config/limits';
import { BaseModalContent, Emoji, Input } from '../design-system/components';
import { palette } from '../design-system/tokens/colors';
import { useAuth } from '../providers/AuthContext';
import { useNotifyWhenOnline, useSync } from '../providers/SyncProvider';
import { useTheme } from '../providers/ThemeProvider';
import { getApiErrorMessage } from '../services/apiError';
import type {
  ListCreatePayload,
  ListRankingMode,
  ListSimple,
} from '../services/listsService';
import { localLibrary } from '../services/localLibrary';
import { confirmDestructive } from '../utils/confirm';
import { newId } from '../utils/id';
import {
  RANKING_MODE_CHOICES,
  RankingModeSelector,
} from './ListRankingOptions';

export interface CreatedList {
  listId: string;
  title: string;
}

export interface CreateListContentHandle {
  requestClose: () => Promise<boolean>;
}

interface CreateListContentProps {
  onClose: () => void;
  onSuccess: (list: ListSimple) => void;
  existingLists: ListSimple[];
  initialTitle?: string;
}

const MULTILINE_INPUT_STYLE = { textAlignVertical: 'top' } as const;

type CreateListView = 'overview' | 'description' | 'ranking-mode';

export const CreateListContent = forwardRef<
  CreateListContentHandle,
  CreateListContentProps
>(function CreateListContent(
  { onClose, onSuccess, existingLists, initialTitle = '' },
  ref
) {
  const { user, token } = useAuth();
  const { mutate } = useSync();
  const notify = useNotifyWhenOnline();
  const { scheme } = useTheme();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState('');
  const [rankingMode, setRankingMode] = useState<ListRankingMode>('rank');
  const [view, setView] = useState<CreateListView>('overview');
  const [isLoading, setIsLoading] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const titleRef = useRef<TextInputInstance>(null);
  const hasVisitedOptionalFieldRef = useRef(false);
  const loadingRef = useRef(false);
  const rankingChoice = RANKING_MODE_CHOICES.find(
    (choice) => choice.value === rankingMode
  );

  useEffect(() => {
    if (fieldError) titleRef.current?.focus();
  }, [fieldError]);

  const clearForm = useCallback(() => {
    setTitle('');
    setDescription('');
    setRankingMode('rank');
    setView('overview');
    setFieldError(null);
  }, []);

  const requestClose = useCallback(async () => {
    if (loadingRef.current) return false;
    const dirty =
      title.trim() !== initialTitle.trim() ||
      description.trim() !== '' ||
      rankingMode !== 'rank';
    if (
      dirty &&
      !(await confirmDestructive(
        'Discard changes?',
        'Your unsaved changes will be discarded.',
        'Discard'
      ))
    )
      return false;
    clearForm();
    onClose();
    return true;
  }, [clearForm, description, initialTitle, onClose, rankingMode, title]);

  useImperativeHandle(ref, () => ({ requestClose }), [requestClose]);

  const openDescription = () => {
    hasVisitedOptionalFieldRef.current = true;
    setView('description');
  };

  const returnToOverview = () => setView('overview');

  const handleCreate = async () => {
    if (loadingRef.current) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFieldError('Title is required');
      return;
    }
    if (Array.from(trimmedTitle).length > MAX_TITLE_LENGTH) {
      setFieldError(`Title must be ${MAX_TITLE_LENGTH} characters or less`);
      return;
    }
    if (existingLists.some((list) => list.title === trimmedTitle)) {
      setFieldError('List already exists for current user');
      return;
    }
    if (!token || !user) {
      notify('Authentication required');
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setFieldError(null);
    const listId = newId();
    const now = new Date().toISOString();
    const payload: ListCreatePayload = {
      list_id: listId,
      title: trimmedTitle,
      description: description.trim(),
      icon: null,
      ranking_mode: rankingMode,
    };
    const localList: ListSimple = {
      ...payload,
      created_at: now,
      updated_at: now,
      item_count: 0,
      position: null,
    };
    try {
      const outcome = await mutate(
        {
          id: newId(),
          createdAt: now,
          kind: 'list.create',
          listId,
          list: payload,
        },
        {
          applyLocal: () =>
            localLibrary.applyLocalListCreate(user.id, localList),
          rollbackLocal: () =>
            localLibrary.applyLocalListDelete(user.id, listId),
        }
      );
      if (outcome.status === 'rejected') {
        if (outcome.message.includes('already exists')) {
          setFieldError(outcome.message);
        } else {
          notify(outcome.message);
        }
        return;
      }
      clearForm();
      onSuccess(localList);
    } catch (error) {
      notify(
        getApiErrorMessage(error, 'Failed to create list. Please try again.')
      );
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <BaseModalContent
      emoji={view === 'overview' ? '📋' : view === 'description' ? '📝' : '🏆'}
      title={
        view === 'overview'
          ? 'Create new list'
          : view === 'description'
            ? 'Description'
            : 'Ranking mode'
      }
      isLoading={isLoading}
      submitText={view === 'overview' ? 'Create' : 'Done'}
      closeText={view === 'overview' ? 'Cancel' : 'Back'}
      onClose={() => {
        if (view === 'overview') {
          void requestClose();
        } else {
          returnToOverview();
        }
      }}
      onSubmit={view === 'overview' ? handleCreate : returnToOverview}
    >
      {view === 'overview' ? (
        <>
          <Input
            emoji="🏷️"
            ref={titleRef}
            label="Title"
            placeholder="Enter list title"
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              setFieldError(null);
            }}
            error={fieldError ?? undefined}
            maxLength={MAX_TITLE_LENGTH}
            showCount
            editable={!isLoading}
            autoFocus={!hasVisitedOptionalFieldRef.current}
            returnKeyType="done"
            onSubmitEditing={() => void handleCreate()}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Description: ${description.trim() || 'Not set'}`}
            accessibilityHint="Edit the list description"
            accessibilityState={{ disabled: isLoading }}
            disabled={isLoading}
            onPress={openDescription}
            style={({ pressed }) => (pressed ? { opacity: 0.7 } : undefined)}
            className="flex-row min-h-11 items-center gap-3 border border-control dark:border-control-dark rounded-[10px] px-3 py-2 mb-4"
          >
            <Emoji symbol="📝" size={20} />
            <View className="flex-1 min-w-0">
              <Text className="text-body-medium font-semibold text-ink dark:text-ink-dark">
                Description
              </Text>
              <Text
                numberOfLines={2}
                className="text-body-small text-ink-muted dark:text-ink-muted-dark"
              >
                {description.trim() || 'Not set'}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={palette[scheme]['ink-muted']}
              accessible={false}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ranking mode: ${rankingChoice?.title}`}
            accessibilityHint="Choose ranking mode"
            accessibilityState={{ disabled: isLoading }}
            disabled={isLoading}
            onPress={() => {
              hasVisitedOptionalFieldRef.current = true;
              setView('ranking-mode');
            }}
            style={({ pressed }) => (pressed ? { opacity: 0.7 } : undefined)}
            className="flex-row min-h-11 items-center gap-3 border border-control dark:border-control-dark rounded-[10px] px-3 py-2 mb-4"
          >
            <Emoji symbol={rankingChoice?.emoji ?? ''} size={20} />
            <View className="flex-1 min-w-0">
              <Text className="text-body-medium font-semibold text-ink dark:text-ink-dark">
                Ranking mode
              </Text>
              <Text className="text-body-small text-ink-muted dark:text-ink-muted-dark">
                {rankingChoice?.title}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={palette[scheme]['ink-muted']}
              accessible={false}
            />
          </Pressable>
        </>
      ) : view === 'description' ? (
        <Input
          emoji="📝"
          label="Description"
          maxLength={MAX_DESCRIPTION_LENGTH}
          showCount
          placeholder="Add a description"
          value={description}
          onChangeText={setDescription}
          multiline
          editable={!isLoading}
          autoFocus
          inputClassName="text-[16px]"
          style={MULTILINE_INPUT_STYLE}
        />
      ) : (
        <RankingModeSelector
          value={rankingMode}
          onChange={setRankingMode}
          disabled={isLoading}
        />
      )}
    </BaseModalContent>
  );
});
