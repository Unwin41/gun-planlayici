import { useEffect } from 'react';

import {
  cancelModelDownload,
  deleteModel,
  downloadModel,
  refreshModelStatus,
  useModelDownload,
} from '@/localModel/download';
import { LOCAL_MODEL, formatBytes } from '@/localModel/model';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';
import { Button, Card, ProgressBar } from './ui';

/** Download / remove the on-device coach model. Used in onboarding and in Settings. */
export function LocalModelCard({ centered = false }: { centered?: boolean }) {
  const theme = useTheme();
  const { status, bytes, total, error } = useModelDownload();
  const align = centered ? ({ textAlign: 'center' } as const) : undefined;
  const size = formatBytes(LOCAL_MODEL.approxBytes);
  const expected = total > 0 ? total : LOCAL_MODEL.approxBytes;

  useEffect(() => refreshModelStatus(), []);

  return (
    <Card>
      <ThemedText type="smallBold" style={align}>
        {LOCAL_MODEL.name} (~{size})
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={align}>
        {LOCAL_MODEL.blurb}
      </ThemedText>

      {status === 'downloading' ? (
        <>
          <ProgressBar value={bytes / expected} />
          <ThemedText type="small" themeColor="textSecondary" style={align}>
            {formatBytes(bytes)} / {formatBytes(expected)} indirildi. Uygulamayı açık tut.
          </ThemedText>
          <Button label="İptal" kind="secondary" onPress={cancelModelDownload} />
        </>
      ) : status === 'ready' ? (
        <>
          <ThemedText type="small" style={[{ color: theme.success }, align]}>
            İndirildi, bu telefonda hazır.
          </ThemedText>
          <Button label="Modeli sil" kind="secondary" onPress={() => deleteModel()} />
        </>
      ) : (
        <>
          {error ? <ThemedText type="small" style={[{ color: theme.danger }, align]}>{error}</ThemedText> : null}
          <ThemedText type="small" themeColor="textSecondary" style={align}>
            Dosya büyük, Wi-Fi’ye bağlıyken indirmeni öneririm. İstersen sonra Ayarlar’dan da indirebilirsin.
          </ThemedText>
          <Button label={error ? 'Tekrar dene' : `İndir (${size})`} onPress={() => void downloadModel()} />
        </>
      )}
    </Card>
  );
}
