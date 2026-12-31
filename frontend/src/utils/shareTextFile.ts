import { File, Paths } from 'expo-file-system';
import { Share } from 'react-native';

export async function shareTextFile(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, 'share', name);
  file.create({ intermediates: true, overwrite: true });
  await file.write(text);
  await Share.share({ url: file.uri });
}
