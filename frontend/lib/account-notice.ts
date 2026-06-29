const ACCOUNT_NOTICE_PREFIX = "[입금 계좌 안내]";

export function parseAccountNoticeContent(content: string): {
  prefix: string;
  accountText: string;
} | null {
  if (!content.includes(ACCOUNT_NOTICE_PREFIX)) return null;

  const accountText = content.replace(ACCOUNT_NOTICE_PREFIX, "").trim();
  if (!accountText) return null;

  return {
    prefix: ACCOUNT_NOTICE_PREFIX,
    accountText,
  };
}
