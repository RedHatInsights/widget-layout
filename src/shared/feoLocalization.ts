import type { ChromeAPI } from '@redhat-cloud-services/types';
import useChrome from '@redhat-cloud-services/frontend-components/useChrome';

export type FeoMessages = Readonly<Record<string, string>>;

export function useChromeWithFeoMessages(): ChromeAPI & { readonly feoMessages?: FeoMessages } {
  // The installed types can lag the host, and older hosts do not publish this field.
  return useChrome();
}

export function overlayField<T extends string | undefined>(
  english: T,
  prefix: string | undefined,
  field: 'title' | 'headerLink.title' | 'displayName',
  messages: FeoMessages | undefined
): string | T {
  const key = prefix && `${prefix}.${field}`;
  const translated = key && messages && Object.prototype.hasOwnProperty.call(messages, key) ? messages[key] : undefined;
  return typeof translated === 'string' && translated.trim() ? translated : english;
}

export function overlayWidgetTitle(english: string | undefined, prefix: string | undefined, messages: FeoMessages | undefined): string | undefined {
  return overlayField(english, prefix, 'title', messages);
}
