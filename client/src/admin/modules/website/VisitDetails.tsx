import { useAdminCopy } from '../../shared/copy';
import type { VisitMetadata } from '../../shared/data';

const countryNames = {
  vi: new Intl.DisplayNames('vi', { type: 'region' }),
  en: new Intl.DisplayNames('en', { type: 'region' }),
};

export function VisitDetails({ visit }: { visit: VisitMetadata }) {
  const { t, locale } = useAdminCopy();
  const country = visit.locationCountry ? countryNames[locale].of(visit.locationCountry) : undefined;
  const region = visit.locationRegion?.toLowerCase() !== visit.locationCity?.toLowerCase() ? visit.locationRegion : null;
  const location = [visit.locationCity, region, country].filter(Boolean).join(', ');
  const device = [visit.deviceType && t(visit.deviceType), visit.operatingSystem, visit.browser].filter(Boolean).join(' · ');
  return <>
    <div><dt>{t('Approximate location')}</dt><dd>{location || t('Unavailable')}</dd></div>
    <div><dt>{t('Network')}</dt><dd>{visit.network || t('Unknown network')}</dd></div>
    <div><dt>{t('Device')}</dt><dd>{device || t('Unavailable')}</dd></div>
  </>;
}
