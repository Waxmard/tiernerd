import type { Item, Wish } from './itemsService.ts';
import type { ListRankingMode } from './listsService.ts';
import { formatScore } from './rankingEngine.ts';

const note = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

export function buildListExport(list: {
  title: string;
  description: string | null;
  rankingMode: ListRankingMode;
  items: Pick<Item, 'name' | 'description' | 'rating'>[];
  wishes: Pick<Wish, 'name' | 'description'>[];
}): string {
  const header = [`List: ${list.title}`];
  const description = note(list.description);
  if (description) header.push(`Description: ${description}`);
  const sections = [header.join('\n')];
  if (list.items.length > 0) {
    const lines = list.items.map((item, index) => {
      const score =
        list.rankingMode === 'score' ? ` (${formatScore(item.rating)}/10)` : '';
      const n = note(item.description);
      return `${index + 1}. ${item.name}${score}${n && `: ${n}`}`;
    });
    sections.push(['Ranked, best first:', ...lines].join('\n'));
  }
  if (list.wishes.length > 0) {
    const lines = list.wishes.map((wish) => {
      const n = note(wish.description);
      return `- ${wish.name}${n && `: ${n}`}`;
    });
    sections.push(['Wishlist, not ranked yet:', ...lines].join('\n'));
  }
  return sections.join('\n\n');
}
