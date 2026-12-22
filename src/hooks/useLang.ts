import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '../types';
import { readStorage, writeStorage } from '../utils/storage';

const LANG_STORAGE_KEY = 'travel-companion-lang';

export function useLang() {
  const [lang, setLangState] = useState<Lang>(() => {
    const stored = readStorage(LANG_STORAGE_KEY);
    return stored === 'en' ? 'en' : 'th';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    writeStorage(LANG_STORAGE_KEY, lang);
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'th' ? 'en' : 'th'));
  }, []);

  return { lang, setLang, toggleLang };
}
