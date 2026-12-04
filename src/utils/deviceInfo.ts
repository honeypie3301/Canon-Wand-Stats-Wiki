export interface ClientEnvironment {
  os: string;
  browser: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet';
}

export function detectClientEnvironment(): ClientEnvironment {
  if (typeof navigator === 'undefined') {
    return { os: 'Unknown', browser: 'Unknown', deviceType: 'Desktop' };
  }

  const ua = navigator.userAgent || '';
  const platform = (navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '';
  const maxTouch = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;

  let os = 'Unknown';
  if (/Windows NT/i.test(ua) || /Win/i.test(platform)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && maxTouch > 1)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua) || /Mac/i.test(platform)) os = 'macOS';
  else if (/CrOS/i.test(ua)) os = 'ChromeOS';
  else if (/Linux/i.test(ua) || /Linux/i.test(platform)) os = 'Linux';

  let browser = 'Unknown';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome|Chromium/i.test(ua)) browser = 'Safari';

  let deviceType: 'Desktop' | 'Mobile' | 'Tablet' = 'Desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (os === 'Android' && !/Mobile/i.test(ua)) || (os === 'iOS' && maxTouch > 1 && !/iPhone|iPod/i.test(ua))) {
    deviceType = 'Tablet';
  } else if (/Mobile|iPhone|iPod|Android.*Mobile/i.test(ua)) {
    deviceType = 'Mobile';
  }

  return { os, browser, deviceType };
}
