import type { Ref } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Pressable, Text, View } from 'react-native';
import { Emoji } from '../design-system/components';
import type { ListIcon } from '../design-system/tokens/colors';
import type { Item } from '../services/itemsService';
import type {
  ListOptionsInput,
  ListRankingMode,
} from '../services/listsService';
import {
  NavBackButton,
  NavBarTitle,
  NavProfileButton,
  ScreenNavBar,
} from './ImmersiveBoard';
import {
  type ListOptionsHandle,
  ListRankingOptions,
} from './ListRankingOptions';
import { ListShareButton } from './ListShareButton';
import type { Wishlist } from './useWishlist';

interface ListNavBarProps {
  title: string;
  icon: ListIcon | null;
  scrolled: boolean;
  description: string | null;
  optionsKey: string;
  rankingMode: ListRankingMode;
  optionsDisabled: boolean;
  items: Item[];
  wishlist: Pick<Wishlist, 'wishes' | 'status'>;
  optionsRef: Ref<ListOptionsHandle>;
  onSaveOptions: (options: ListOptionsInput) => Promise<void>;
  onOptionsVisibilityChange: (open: boolean) => void;
  missingEmojiCount: number;
  onFillEmojis: () => Promise<void>;
  deleteDisabled: boolean;
  onOpenProfile: () => void;
  onBack: () => void;
  onDelete: () => void;
}

export function ListNavBar({
  title,
  icon,
  scrolled,
  description,
  optionsKey,
  rankingMode,
  optionsDisabled,
  items,
  wishlist,
  optionsRef,
  onSaveOptions,
  onOptionsVisibilityChange,
  missingEmojiCount,
  onFillEmojis,
  deleteDisabled,
  onOpenProfile,
  onBack,
  onDelete,
}: ListNavBarProps) {
  const emoji = icon || null;
  return (
    <ScreenNavBar scrolled={scrolled}>
      <NavBackButton label="Lists" compact={scrolled} onPress={onBack} />
      <NavBarTitle visible={scrolled}>
        {emoji ? `${emoji} ${title}` : title}
      </NavBarTitle>
      <ListShareButton
        title={title}
        description={description}
        rankingMode={rankingMode}
        items={items}
        wishes={wishlist.wishes}
        disabled={optionsDisabled || wishlist.status !== 'loaded'}
      />
      <ListRankingOptions
        ref={optionsRef}
        key={optionsKey}
        title={title}
        description={description}
        rankingMode={rankingMode}
        icon={icon}
        disabled={optionsDisabled}
        onSave={onSaveOptions}
        onVisibilityChange={onOptionsVisibilityChange}
        missingEmojiCount={missingEmojiCount}
        onFillEmojis={onFillEmojis}
        deleteDisabled={deleteDisabled}
        onDelete={onDelete}
      />
      <NavProfileButton onPress={onOpenProfile} />
    </ScreenNavBar>
  );
}

interface ListTitleBlockProps {
  title: string;
  icon: ListIcon | null;
  description: string | null;
  loading: boolean;
  optionsDisabled: boolean;
  onOpenOptions: (target: 'title' | 'description' | 'icon') => void;
  onTitleLayout: (event: LayoutChangeEvent) => void;
}

export function ListTitleBlock({
  title,
  icon,
  description,
  loading,
  optionsDisabled,
  onOpenOptions,
  onTitleLayout,
}: ListTitleBlockProps) {
  const emoji = icon || null;
  const titleLength = Array.from(title).length;
  const titleClass =
    titleLength <= 24
      ? 'text-[32px] leading-[38px]'
      : titleLength <= 48
        ? 'text-[26px] leading-[32px]'
        : 'text-[22px] leading-[28px]';
  return (
    <View className="px-1 pt-1 pb-4">
      {!emoji ? null : loading ? (
        <View accessible={false} className="h-12" />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`List emoji: ${emoji}`}
          accessibilityHint="Opens the emoji picker"
          accessibilityState={{ disabled: optionsDisabled }}
          disabled={optionsDisabled}
          className="self-start h-12 justify-center"
          hitSlop={10}
          onPress={() => onOpenOptions('icon')}
          style={({ pressed }) =>
            pressed && !optionsDisabled ? { opacity: 0.7 } : undefined
          }
        >
          <Emoji symbol={emoji} size={40} />
        </Pressable>
      )}
      <Pressable
        onLayout={onTitleLayout}
        accessibilityRole="header"
        accessibilityLabel={title}
        accessibilityHint={optionsDisabled ? undefined : 'Edit list title'}
        onPress={optionsDisabled ? undefined : () => onOpenOptions('title')}
        className="mt-1"
        style={({ pressed }) =>
          pressed && !optionsDisabled ? { opacity: 0.7 } : undefined
        }
      >
        <Text
          className={`font-display-bold tracking-[-0.4px] text-ink dark:text-ink-dark ${titleClass}`}
        >
          {title}
        </Text>
      </Pressable>
      {description?.trim() ? (
        <Pressable
          accessibilityRole={optionsDisabled ? undefined : 'button'}
          accessibilityHint={
            optionsDisabled ? undefined : 'Edit list description'
          }
          onPress={
            optionsDisabled ? undefined : () => onOpenOptions('description')
          }
          className="mt-1.5 min-h-11 justify-center"
          hitSlop={10}
          style={({ pressed }) =>
            pressed && !optionsDisabled ? { opacity: 0.7 } : undefined
          }
        >
          <Text className="text-prose-large text-ink dark:text-ink-dark">
            {description}
          </Text>
        </Pressable>
      ) : null}
      {loading ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-1 text-body-small text-ink-muted dark:text-ink-muted-dark"
        >
          Loading list…
        </Text>
      ) : null}
    </View>
  );
}
