import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { extractPayload } from './transfer';

/** Read a transfer link from the clipboard and open the import screen. */
export async function pasteTransferLink(): Promise<void> {
  const text = await Clipboard.getStringAsync();
  const d = text ? extractPayload(text) : null;
  if (!d) {
    Alert.alert('No transfer link found', 'In the web app, tap "Move to the app", then "Copy link instead", and come back here.');
    return;
  }
  router.push({ pathname: '/import', params: { d } });
}
