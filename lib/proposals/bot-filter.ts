const PREVIEW_BOT_PATTERNS = [
  /WhatsApp/i,
  /Slackbot/i,
  /facebookexternalhit/i,
  /Facebot/i,
  /Twitterbot/i,
  /LinkedInBot/i,
  /Discordbot/i,
  /TelegramBot/i,
  /Googlebot/i,
  /bingbot/i,
  /HeadlessChrome/i,
];

/**
 * Detects link-unfurlers, social preview bots, and search crawlers so they
 * never inflate client view counts or trigger founder open alerts.
 */
export function isPreviewBot(userAgent?: string | null): boolean {
  if (!userAgent) return false;
  return PREVIEW_BOT_PATTERNS.some((pattern) => pattern.test(userAgent));
}
