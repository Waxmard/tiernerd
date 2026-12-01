import { Text, View } from 'react-native';
import { BaseModalContent, Button, Emoji } from '../design-system/components';
import type { Wish } from '../services/itemsService';
import { EmojiPickerField } from './EmojiPicker';

export function WishDetailContent({
  wish,
  listTitle,
  canMutate,
  isBusy,
  onRank,
  onRemove,
  onIconChange,
  onClose,
}: {
  wish: Wish;
  listTitle: string;
  canMutate: boolean;
  isBusy: boolean;
  onRank: () => void;
  onRemove: () => void;
  onIconChange: (icon: string | null) => void;
  onClose: () => void;
}) {
  const blocked = !canMutate || isBusy;
  return (
    <BaseModalContent
      title={wish.name}
      emoji={wish.icon ?? undefined}
      onClose={onClose}
      footer={
        <View className="gap-2">
          <Button
            title="Rank it"
            onPress={onRank}
            disabled={blocked}
            fullWidth
            icon={<Emoji symbol="⚖️" size={18} />}
          />
          <Button
            title="Remove from wishlist"
            variant="text"
            onPress={onRemove}
            disabled={blocked}
            fullWidth
            textClassName="text-danger-text dark:text-danger-text-dark"
            icon={<Emoji symbol="🗑️" size={18} />}
          />
          <Button
            title="Close details"
            variant="text"
            onPress={onClose}
            fullWidth
          />
        </View>
      }
    >
      <View className="gap-3 pb-4">
        {wish.description ? (
          <Text className="text-prose-large text-ink dark:text-ink-dark">
            {wish.description}
          </Text>
        ) : null}
        <EmojiPickerField
          label="Item emoji"
          value={wish.icon}
          onChange={onIconChange}
          suggestFor={{
            name: wish.name,
            kind: 'item',
            description: wish.description,
            listTitle,
          }}
          disabled={blocked}
        />
      </View>
    </BaseModalContent>
  );
}
