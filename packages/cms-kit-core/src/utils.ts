import { type ClassValue, clsx } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return (clsx(inputs))
}

export function localizeDigits(value: string | number, _lang: 'en' | 'bn') {
  // PPG is English-only; retain the shared signature for package compatibility.
  return String(value)
}

export function localizeText(value: string, lang: 'en' | 'bn') {
  return localizeDigits(value, lang)
}
