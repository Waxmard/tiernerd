export async function shareTextFile(name: string, text: string): Promise<void> {
  await navigator.share({
    files: [new File([text], name, { type: 'text/plain' })],
  });
}
