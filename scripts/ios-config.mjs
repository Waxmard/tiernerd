import { readFileSync } from 'node:fs';
import { BlockList, isIP } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const privateRanges = new BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16],
]) privateRanges.addSubnet(address, prefix, 'ipv4');
privateRanges.addSubnet('fc00::', 7, 'ipv6');
privateRanges.addSubnet('fe80::', 10, 'ipv6');

export function validateIosConfig(apiUrl, clientId) {
  if (!/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId ?? '')) {
    throw new Error('Set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID to a valid iOS Google OAuth client ID.');
  }

  let url;
  try {
    url = new URL(apiUrl);
  } catch {
    throw new Error('EXPO_PUBLIC_API_URL must be a public HTTPS URL.');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  const ipVersion = isIP(host);
  const privateAddress = ipVersion !== 0 &&
    (host.startsWith('::') || privateRanges.check(host, `ipv${ipVersion}`));
  if (url.protocol !== 'https:' || url.username || url.password ||
      host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') ||
      privateAddress) {
    throw new Error('EXPO_PUBLIC_API_URL must be a public HTTPS URL, not localhost or a private network address.');
  }
}

export function validateReactRendererVersion(reactVersion, rendererSource) {
  const match = /reconcilerVersion:\s*"([^"]+)"/.exec(rendererSource ?? '');
  const reconcilerVersion = match?.[1];
  if (!reconcilerVersion || reconcilerVersion !== reactVersion) {
    throw new Error(
      `Incompatible React versions: react is ${reactVersion} but react-native renderer requires ${reconcilerVersion ?? 'unknown'}.`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const reactPkg = JSON.parse(readFileSync(resolve(rootDir, 'frontend/node_modules/react/package.json'), 'utf8'));
    const rendererSource = readFileSync(
      resolve(rootDir, 'frontend/node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-prod.js'),
      'utf8',
    );
    validateReactRendererVersion(reactPkg.version, rendererSource);
    validateIosConfig(process.env.EXPO_PUBLIC_API_URL, process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
