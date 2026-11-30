import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { Newsreader_400Regular_Italic } from '@expo-google-fonts/newsreader/400Regular_Italic';
import { loadAsync } from 'expo-font';

void loadAsync({
  'BricolageGrotesque-SemiBold': BricolageGrotesque_600SemiBold,
  'BricolageGrotesque-Bold': BricolageGrotesque_700Bold,
  'Newsreader-Italic': Newsreader_400Regular_Italic,
});
