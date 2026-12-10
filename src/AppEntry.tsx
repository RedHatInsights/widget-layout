import React from 'react';
import { useChromeLocale } from '@redhat-cloud-services/frontend-components/useChromeLocale';
import { IntlMessagesProvider } from './shared/i18n';
import App from './App';

const AppEntry = () => {
  const locale = useChromeLocale() ?? 'en';
  return (
    <IntlMessagesProvider locale={locale}>
      <App />
    </IntlMessagesProvider>
  );
};

export default AppEntry;
