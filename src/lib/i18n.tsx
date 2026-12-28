import { createContext, useContext, useState, type ReactNode } from 'react';

export type Lang = 'en' | 'rw';
const translations: Record<Lang, Record<string, string>> = {
  en: {
    'nav.home': 'Home',
    'nav.marketplace': 'Gift Shop',
    'nav.spin': 'Spin & Win',
    'nav.verify': 'Pay & Verify',
    'nav.newyear': 'New Year 2027',
    'nav.orders': 'My Orders',
    'nav.cart': 'Cart',
    'nav.faq': 'FAQ',
    'nav.contact': 'Contact',
    'nav.login': 'Log in',
    'nav.register': 'Register',
    'nav.dashboard': 'Dashboard',
    'nav.logout': 'Log out',
    'slogan1': 'CELEBRATE MORE. GIFT MORE.',
    'slogan2': 'DISCOVER. SHOP. CELEBRATE. SHARE.',
  },
  rw: {
    'nav.home': 'Ahabanza',
    'nav.marketplace': 'Isoko rya Gifts',
    'nav.spin': 'Zunguka & Winshe',
    'nav.verify': 'Ishyura & Hindura',
    'nav.newyear': 'Umwaka Mushya 2027',
    'nav.orders': 'Itegeko Ryanjye',
    'nav.cart': 'Igitebo',
    'nav.faq': 'Ibibazo',
    'nav.contact': 'Twandikire',
    'nav.login': 'Injira',
    'nav.register': 'Iyandikishe',
    'nav.dashboard': 'Imbonerahamwe',
    'nav.logout': 'Sohoka',
    'slogan1': 'IMENA KIRIZA. DUHE GIFTS.',
    'slogan2': 'VUMBURA. GUURA. IMENA. SASHA.',
  },
};

interface LangCtx { lang: Lang; setLang: (lang: Lang) => void; t: (key: string) => string }
const LangContext = createContext<LangCtx>({ lang: 'en', setLang: () => {}, t: (key) => key });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => localStorage.getItem('rbg_lang') === 'rw' ? 'rw' : 'en');
  const setLang = (value: Lang) => {
    setLangState(value);
    localStorage.setItem('rbg_lang', value);
  };
  const t = (key: string) => translations[lang][key] ?? translations.en[key] ?? key;
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);
