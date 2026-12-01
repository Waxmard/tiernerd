import { useRef, useState } from 'react';
import { useNotify } from '../providers/NotificationProvider';
import { aiService } from '../services/aiService';
import { getApiErrorMessage } from '../services/apiError';

export function useSuggestNextItem(options: {
  token: string | null;
  listId: string;
  identity: string;
  isBlocked: () => boolean;
  onSuggestion: (name: string) => Promise<unknown>;
}): { isSuggesting: boolean; suggest: () => Promise<void> } {
  const { token, listId, identity, isBlocked, onSuggestion } = options;
  const notify = useNotify();
  const [isSuggesting, setIsSuggesting] = useState(false);
  const state = useRef<{ identity: string; names: string[] }>({
    identity,
    names: [],
  });
  if (state.current.identity !== identity) {
    state.current = { identity, names: [] };
  }

  const suggest = async () => {
    if (!token || isBlocked()) return;
    setIsSuggesting(true);
    try {
      const name = await aiService.suggestNextItem(
        listId,
        state.current.names,
        token
      );
      if (state.current.identity !== identity || isBlocked()) return;
      state.current.names = [...state.current.names, name].slice(-50);
      await onSuggestion(name);
    } catch (err) {
      if (state.current.identity === identity)
        notify(
          getApiErrorMessage(err, "Couldn't suggest an item. Try again."),
          '⚠️'
        );
    } finally {
      setIsSuggesting(false);
    }
  };

  return { isSuggesting, suggest };
}
