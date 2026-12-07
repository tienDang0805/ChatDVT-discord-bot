const captionAppPath = '/apps/td-livecaptionandtrans';

export const LIVE_CAPTION_APP = {
  name: 'TD Live Caption & Trans',
  path: captionAppPath,
  privacyPath: `${captionAppPath}/privacy`,
  previewImage: '/images/apps/td-livecaptionandtrans-pip.png',
  promoImage: '/images/apps/td-livecaptionandtrans-promo.png',
  description: {
    vi: 'Hai dòng phụ đề tiếng Anh nổi cho podcast và video trong Chrome. Bôi đen để xem nghĩa tiếng Việt và từ loại ngay trên thiết bị.',
    en: 'Two lines of floating English captions for podcasts and videos in Chrome. Select a word to look up its Vietnamese meaning and word class on your device.',
  },
  privacyTitle: {
    vi: 'Chính sách riêng tư của TD Live Caption & Trans',
    en: 'TD Live Caption & Trans privacy policy',
  },
  privacyDescription: {
    vi: 'Cách TD Live Caption & Trans xử lý âm thanh, phụ đề và bản dịch trong Chrome.',
    en: 'How TD Live Caption & Trans handles audio, captions and translations in Chrome.',
  },
} as const;
