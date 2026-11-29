import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { en } from './en';
import { Dictionary, es } from './es';
import { pt } from './pt';

export type Lang = 'es' | 'en' | 'pt';

export const LANGUAGES: { code: Lang; label: string; short: string; htmlLang: string }[] = [
  { code: 'es', label: 'Español', short: 'ES', htmlLang: 'es-AR' },
  { code: 'en', label: 'English', short: 'EN', htmlLang: 'en' },
  { code: 'pt', label: 'Português', short: 'PT', htmlLang: 'pt-BR' },
];

const DICTIONARIES: Record<Lang, Dictionary> = { es, en, pt };
const STORAGE_KEY = 'neoplus:lang';

function initialLang(): Lang {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {}
  if (saved && saved in DICTIONARIES) return saved as Lang;
  const browser = navigator.language.slice(0, 2).toLowerCase();
  return browser in DICTIONARIES ? (browser as Lang) : 'es';
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  private document = inject(DOCUMENT);
  readonly lang = signal<Lang>(initialLang());
  /** Textos del idioma activo; leerlo desde una plantilla la re-renderiza al cambiar de idioma. */
  readonly t = computed(() => DICTIONARIES[this.lang()]);
  readonly current = computed(() => LANGUAGES.find((l) => l.code === this.lang())!);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, this.lang());
      } catch {}
      this.document.documentElement.lang = this.current().htmlLang;
      this.document.title = this.t().meta.title;
    });
  }
}
