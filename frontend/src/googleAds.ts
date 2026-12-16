declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const GOOGLE_ADS_CONVERSION_SEND_TO = 'AW-18463389736/pGVNCL3mps0dEKjwg-RE';
const NEW_TEACHER_CONVERSION_MARKER = 'optimus_google_ads_new_teacher_';

export function trackNewTeacherRegistration(userId: number): void {
  if (!Number.isSafeInteger(userId) || userId <= 0) return;

  const markerKey = `${NEW_TEACHER_CONVERSION_MARKER}${userId}`;
  try {
    if (localStorage.getItem(markerKey)) return;
    localStorage.setItem(markerKey, '1');
  } catch {
    try {
      if (sessionStorage.getItem(markerKey)) return;
      sessionStorage.setItem(markerKey, '1');
    } catch {
      return;
    }
  }

  try {
    window.gtag?.('event', 'conversion', {
      send_to: GOOGLE_ADS_CONVERSION_SEND_TO,
      value: 1.0,
      currency: 'PKR',
      transaction_id: String(userId),
    });
  } catch {
    // Tracking must never affect account creation or navigation.
  }
}
