import { ADS_ENABLED } from '../config/support';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export type AdSlotPlacement = 'header' | 'below-tool' | 'footer';

export function AdSlot({ placement }: { placement: AdSlotPlacement }) {
  const language = useAppStore((state) => state.language);
  if (!ADS_ENABLED) return null;

  return (
    <aside
      aria-label={getTranslations(language).ads.label}
      data-ad-slot={placement}
      className="mx-auto my-8 min-h-[250px] w-full max-w-[970px]"
    />
  );
}
