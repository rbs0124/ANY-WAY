import AsyncStorage from "@react-native-async-storage/async-storage";

export type SignupDraft = {
  email: string;
  password: string;
  passwordConfirm: string;
  nickname: string;
};

const SIGNUP_DRAFT_KEY = "@anyway/signup_draft";

let signupDraft: SignupDraft | null = null;

export async function setSignupDraft(draft: SignupDraft): Promise<void> {
  signupDraft = draft;
  await AsyncStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(draft));
}

export async function loadSignupDraft(): Promise<SignupDraft | null> {
  if (signupDraft) return signupDraft;

  try {
    const raw = await AsyncStorage.getItem(SIGNUP_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SignupDraft;
    if (
      parsed?.email &&
      parsed?.password &&
      parsed?.passwordConfirm &&
      parsed?.nickname
    ) {
      signupDraft = parsed;
      return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

export function getSignupDraftSync(): SignupDraft | null {
  return signupDraft;
}

export async function clearSignupDraft(): Promise<void> {
  signupDraft = null;
  await AsyncStorage.removeItem(SIGNUP_DRAFT_KEY);
}

export async function hasSignupDraft(): Promise<boolean> {
  return (await loadSignupDraft()) !== null;
}
