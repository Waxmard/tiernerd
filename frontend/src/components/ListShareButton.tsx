import { Ionicons } from '@expo/vector-icons';
import { Pressable } from 'react-native';
import { useNotify } from '../providers/NotificationProvider';
import { useThemeColors } from '../providers/ThemeProvider';
import type { Item, Wish } from '../services/itemsService';
import { buildListExport, listExportFileName } from '../services/listExport';
import type { ListRankingMode } from '../services/listsService';
import { shareTextFile } from '../utils/shareTextFile';

export function ListShareButton({
  title,
  description,
  rankingMode,
  items,
  wishes,
  disabled,
}: {
  title: string;
  description: string | null;
  rankingMode: ListRankingMode;
  items: Item[];
  wishes: Wish[];
  disabled: boolean;
}) {
  const colors = useThemeColors();
  const notify = useNotify();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Share list"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() =>
        shareTextFile(
          listExportFileName(title),
          buildListExport({ title, description, rankingMode, items, wishes })
        ).catch(() => notify("Couldn't open the share sheet."))
      }
      style={({ pressed }) =>
        pressed && !disabled ? { opacity: 0.7 } : undefined
      }
      className="w-11 h-11 items-center justify-center shrink-0"
    >
      <Ionicons
        name="share-outline"
        size={24}
        color={colors['ink-muted']}
        accessible={false}
        style={{ opacity: disabled ? 0.4 : 1 }}
      />
    </Pressable>
  );
}
