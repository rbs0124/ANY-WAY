/** DB bank_account 저장 형식: "{은행명} {계좌번호}" */
export function formatBankAccountStorage(
  bankName: string,
  accountNumber: string,
): string {
  return `${bankName.trim()} ${accountNumber.trim()}`;
}

export function parseBankAccount(stored: string | null | undefined): {
  bank: string;
  accountNumber: string;
} {
  if (!stored?.trim()) {
    return { bank: "", accountNumber: "" };
  }

  const trimmed = stored.trim();
  const lastSpace = trimmed.lastIndexOf(" ");
  if (lastSpace <= 0) {
    return { bank: "", accountNumber: trimmed };
  }

  const bank = trimmed.slice(0, lastSpace).trim();
  const accountNumber = trimmed.slice(lastSpace + 1).trim();
  if (!/^\d+$/.test(accountNumber)) {
    return { bank: "", accountNumber: trimmed };
  }

  return { bank, accountNumber };
}

/** BANK_LIST id 매칭 (없으면 null) */
export function matchBankId(
  bankName: string,
  bankList: readonly {
    id: string;
    name: string;
    aliases?: string[];
  }[],
): string | null {
  const normalized = bankName.trim();
  for (const bank of bankList) {
    if (bank.name === normalized) {
      return bank.id;
    }
    if (bank.aliases?.includes(normalized)) {
      return bank.id;
    }
  }
  return null;
}
