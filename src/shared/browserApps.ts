const captionAppPath = '/apps/td-livecaptionandtrans';

export const LIVE_CAPTION_APP = {
  name: 'TD Live Caption & Trans',
  path: captionAppPath,
  privacyPath: `${captionAppPath}/privacy`,
  previewImage: '/images/apps/td-livecaptionandtrans-pip.png',
  promoImage: '/images/apps/td-livecaptionandtrans-promo.png',
  description: {
    vi: 'Phụ đề tiếng Anh trong khung nổi khi nghe podcast hoặc video trong Chrome. Bôi đen để dịch sang tiếng Việt ngay trên thiết bị.',
    en: 'Floating English captions for podcasts and videos in Chrome. Select text to translate it into Vietnamese on your device.',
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
