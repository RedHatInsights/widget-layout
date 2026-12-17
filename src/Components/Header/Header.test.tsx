import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider, createStore } from 'jotai';
import { IntlProvider } from 'react-intl';
import { Controls } from './Header';
import { loadedLayoutTypeAtom, templateIdAtom } from '../../state/templateAtom';

let mockFeoMessages: Record<string, string> | undefined;
const mockGetBaseDashboardTemplate = jest.fn();

jest.mock('@redhat-cloud-services/frontend-components/useChrome', () => ({
  __esModule: true,
  default: () => ({ feoMessages: mockFeoMessages }),
}));

const mockResetDashboardTemplate = jest.fn().mockResolvedValue(undefined);
jest.mock('../../hooks/useApi', () => ({
  __esModule: true,
  useApi: () => ({
    resetDashboardTemplate: mockResetDashboardTemplate,
    getBaseDashboardTemplate: mockGetBaseDashboardTemplate,
  }),
}));

// react-component-groups pulls in react-jss (ESM-only), which the jest
// transform allowlist does not cover — stub the pieces Header uses
jest.mock('@patternfly/react-component-groups', () => ({
  __esModule: true,
  WarningModal: ({ isOpen, children }: { isOpen: boolean; children: React.ReactNode }) => (isOpen ? <div role="dialog">{children}</div> : null),
}));

const renderControls = (layoutType: string | undefined, store = createStore()) => {
  const wrapper = ({ children }: { children?: React.ReactNode }) => (
    <IntlProvider locale="en">
      <Provider store={store}>{children}</Provider>
    </IntlProvider>
  );
  return render(<Controls layoutType={layoutType} />, { wrapper });
};

describe('Controls', () => {
  beforeEach(() => {
    mockResetDashboardTemplate.mockClear();
    mockGetBaseDashboardTemplate.mockReset();
    mockFeoMessages = undefined;
  });

  it('shows the active base layout name and updates it without refetching when the catalog changes', async () => {
    const layoutType = 'landing-landingPage';
    const i18nKey = 'widgetLayout.landing.landingPage';
    mockGetBaseDashboardTemplate.mockResolvedValue({ name: layoutType, displayName: 'Landing page', i18nKey });
    mockFeoMessages = { [`${i18nKey}.displayName`]: 'Page d’accueil' };
    const { rerender } = renderControls(layoutType);
    expect(mockGetBaseDashboardTemplate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(await screen.findByText('Default layout: Page d’accueil')).toBeInTheDocument();

    mockFeoMessages = { [`${i18nKey}.displayName`]: '登录页' };
    rerender(<Controls layoutType={layoutType} />);
    expect(screen.getByText('Default layout: 登录页')).toBeInTheDocument();

    mockFeoMessages = {};
    rerender(<Controls layoutType={layoutType} />);
    expect(screen.getByText('Default layout: Landing page')).toBeInTheDocument();
    expect(mockGetBaseDashboardTemplate).toHaveBeenCalledTimes(1);
    expect(mockGetBaseDashboardTemplate).toHaveBeenCalledWith(layoutType);
  });

  it('disables reset while the shared store holds another layout type selection', () => {
    const store = createStore();
    store.set(templateIdAtom, 11);
    store.set(loadedLayoutTypeAtom, 'landing-landingPage');

    renderControls('dashboard-insightsDashboard', store);

    // resetting now would discard the previous dashboard's customizations
    expect(screen.getByRole('button', { name: 'Reset to default' })).toBeDisabled();
  });

  it('enables reset once the loaded layout type matches', () => {
    const store = createStore();
    store.set(templateIdAtom, 11);
    store.set(loadedLayoutTypeAtom, 'dashboard-insightsDashboard');

    renderControls('dashboard-insightsDashboard', store);

    expect(screen.getByRole('button', { name: 'Reset to default' })).toBeEnabled();
  });

  it('disables reset when layoutType is omitted while another selection is still loading', () => {
    const store = createStore();
    store.set(templateIdAtom, 11);
    store.set(loadedLayoutTypeAtom, 'dashboard-insightsDashboard');

    renderControls(undefined, store);

    expect(screen.getByRole('button', { name: 'Reset to default' })).toBeDisabled();
  });

  it('enables reset when layoutType is omitted and the landing selection has loaded', () => {
    const store = createStore();
    store.set(templateIdAtom, 11);
    store.set(loadedLayoutTypeAtom, 'landing-landingPage');

    renderControls(undefined, store);

    expect(screen.getByRole('button', { name: 'Reset to default' })).toBeEnabled();
  });
});
