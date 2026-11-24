import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';
import { useAtom, useSetAtom } from 'jotai';
import DebouncePromise from 'awesome-debounce-promise';
import { initialTemplate, loadedLayoutTypeAtom, templateAtom, templateIdAtom } from '../state/templateAtom';
import { layoutVariantAtom } from '../state/layoutAtom';
import {
  DEFAULT_LAYOUT_TYPE,
  ExtendedTemplateConfig,
  LayoutTypes,
  PartialTemplateConfig,
  Variants,
  getDefaultTemplate,
  mapTemplateConfigToExtendedTemplateConfig,
} from '../api/dashboard-templates';
import useCurrentUser from './useCurrentUser';
import { useAddNotification } from '../state/notificationsAtom';
import { useApi } from './useApi';
import { drawerExpandedAtom } from '../state/drawerExpandedAtom';
import { useFlag } from '@unleash/proxy-client-react';

const sidebarBreakpoints = { xl: 1250, lg: 1100, md: 800, sm: 500 };

const messages = defineMessages({
  noHomepageTitle: {
    id: 'widgetLayout.hooks.noHomepageTitle',
    description: 'No homepage dashboard warning notification title',
    defaultMessage: 'No homepage dashboard set',
  },
  noHomepageDescription: {
    id: 'widgetLayout.hooks.noHomepageDescription',
    description: 'No homepage dashboard warning notification description',
    defaultMessage: 'Set a dashboard as your homepage in the Dashboard Hub, or create a new one.',
  },
  fetchFailedTitle: {
    id: 'widgetLayout.hooks.fetchConfigFailedTitle',
    description: 'Dashboard config fetch failure notification title',
    defaultMessage: 'Failed to fetch dashboard template',
  },
  fetchFailedDescription: {
    id: 'widgetLayout.hooks.fetchConfigFailedDescription',
    description: 'Dashboard config fetch failure notification description',
    defaultMessage: 'Try reloading the page.',
  },
  patchFailedTitle: {
    id: 'widgetLayout.hooks.patchFailedTitle',
    description: 'Dashboard config save failure notification title',
    defaultMessage: 'Failed to patch dashboard configuration',
  },
  patchFailedDescription: {
    id: 'widgetLayout.hooks.patchFailedDescription',
    description: 'Dashboard config save failure notification description',
    defaultMessage: 'Your dashboard changes were unable to be saved.',
  },
  notSavedTitle: {
    id: 'widgetLayout.hooks.notSavedTitle',
    description: 'Warning notification title when changes are dropped because no dashboard template is loaded',
    defaultMessage: 'Changes not saved',
  },
  notSavedDescription: {
    id: 'widgetLayout.hooks.notSavedDescription',
    description: 'Warning notification description when changes are dropped because no dashboard template is loaded',
    defaultMessage: 'No dashboard is loaded, so your changes were not saved. Reload the page or create a dashboard first.',
  },
});

const useDashboardConfig = (layoutType: LayoutTypes = DEFAULT_LAYOUT_TYPE) => {
  const intl = useIntl();
  const isNewBackend = useFlag('platform.widget-layout.new-backend');
  const mappedLayoutType = !isNewBackend && layoutType === 'landing-landingPage' ? 'landingPage' : layoutType;
  const [isLoaded, setIsLoaded] = useState(false);
  const [template, setTemplate] = useAtom(templateAtom);
  const [templateId, setTemplateId] = useAtom(templateIdAtom);
  const [loadedLayoutType, setLoadedLayoutType] = useAtom(loadedLayoutTypeAtom);
  const lastNotifiedFailureRef = useRef<LayoutTypes | undefined>(undefined);
  const [, setLayoutVariant] = useAtom(layoutVariantAtom);
  const { currentUser } = useCurrentUser();
  const addNotification = useAddNotification();
  const layoutRef = useRef<HTMLDivElement>(null);
  const api = useApi();
  const debouncedPatchDashboardTemplate = useMemo(() => DebouncePromise(api.patchDashboardTemplate, 1500, { onlyResolvesLast: true }), [api]);
  const setDrawerExpanded = useSetAtom(drawerExpandedAtom);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    if (templateId >= 0 && loadedLayoutType === layoutType) {
      setIsLoaded(true);
      return;
    }

    setDrawerExpanded(false);
    let cancelled = false;

    api
      .getDashboardTemplates(mappedLayoutType)
      .then((templates) => {
        if (cancelled) {
          return;
        }
        lastNotifiedFailureRef.current = undefined;
        // Fall back to the first template of the type when none is marked default,
        // so the dashboard still loads and edits can be saved instead of silently
        // rendering an editable grid whose changes are dropped.
        const customDefaultTemplate = getDefaultTemplate(templates) ?? templates[0];
        if (!customDefaultTemplate) {
          throw new Error('No custom default template found');
        }
        const extendedTemplateConfig = mapTemplateConfigToExtendedTemplateConfig(customDefaultTemplate.templateConfig);
        const currentWidth = layoutRef?.current?.clientWidth || document.body.clientWidth;
        let targetVariant: Variants;
        if (currentWidth >= sidebarBreakpoints.xl) {
          targetVariant = 'xl';
        } else if (currentWidth >= sidebarBreakpoints.lg) {
          targetVariant = 'lg';
        } else if (currentWidth >= sidebarBreakpoints.md) {
          targetVariant = 'md';
        } else {
          targetVariant = 'sm';
        }
        setTemplate(extendedTemplateConfig);
        setTemplateId(customDefaultTemplate.id);
        setLoadedLayoutType(layoutType);
        setLayoutVariant(targetVariant);
      })
      .catch((err) => {
        if (cancelled) {
          return;
        }
        console.error(err);
        setTemplate(initialTemplate);

        // NaN both marks "nothing loaded" for the save guard and triggers
        // exactly one automatic retry (the effect re-runs on the id
        // change). The layout type is marked loaded as well, so this
        // failed state is not mistaken for a stale cross-type selection.
        const isRetry = Number.isNaN(templateId);
        setTemplateId(NaN);
        setLoadedLayoutType(layoutType);

        // Notify only when the automatic retry also failed — a transient
        // first failure that the retry survives never reaches the user.
        if (isRetry && lastNotifiedFailureRef.current !== layoutType) {
          lastNotifiedFailureRef.current = layoutType;
          if (err instanceof Error && err.message === 'No custom default template found') {
            addNotification({
              variant: 'warning',
              title: intl.formatMessage(messages.noHomepageTitle),
              description: intl.formatMessage(messages.noHomepageDescription),
            });
          } else {
            addNotification({
              variant: 'danger',
              title: intl.formatMessage(messages.fetchFailedTitle),
              description: intl.formatMessage(messages.fetchFailedDescription),
            });
          }
        }
      })
      .finally(() => {
        setIsLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser, templateId, layoutType, loadedLayoutType]);

  const saveTemplate = useCallback(
    async (newTemplate: ExtendedTemplateConfig) => {
      if (!(templateId >= 0) || loadedLayoutType !== layoutType) {
        // Warn instead of silently dropping changes when no dashboard template
        // was loaded (e.g. none exists for this layout type), or while another
        // layout type's selection is still in the shared store — saving then
        // would patch the previous page's dashboard. NaN-safe: the reset flow
        // sets the id to NaN while reloading.
        addNotification({
          variant: 'warning',
          title: intl.formatMessage(messages.notSavedTitle),
          description: intl.formatMessage(messages.notSavedDescription),
        });
        return;
      }

      setTemplate(newTemplate);

      try {
        const templateConfig: PartialTemplateConfig = { sm: [], md: [], lg: [], xl: [] };
        (Object.keys(newTemplate) as Variants[]).forEach((variant) => {
          templateConfig[variant] = newTemplate[variant].map((item) => ({
            i: item.i,
            x: item.x,
            y: item.y,
            w: item.w,
            h: item.h,
            maxH: item.maxH,
            minH: item.minH,
            title: item.title || 'Widget',
          }));
        });

        await debouncedPatchDashboardTemplate(templateId, { templateConfig });
      } catch (error) {
        console.error(error);
        addNotification({
          variant: 'danger',
          title: intl.formatMessage(messages.patchFailedTitle),
          description: intl.formatMessage(messages.patchFailedDescription),
        });
      }
    },
    [templateId, loadedLayoutType, layoutType, setTemplate, addNotification]
  );

  // While the shared store still holds another layout type's selection
  // (slow cross-type navigation), don't expose it — the new page must
  // not render, save, or reset the previous page's dashboard. An
  // undefined loadedLayoutType means nothing ever loaded, so the store
  // holds only initial values and there is nothing stale to hide.
  const isStaleSelection = loadedLayoutType !== undefined && loadedLayoutType !== layoutType;

  return {
    template: isStaleSelection ? initialTemplate : template,
    templateId: isStaleSelection ? NaN : templateId,
    isLoaded: !isStaleSelection && isLoaded,
    saveTemplate,
    layoutRef,
  };
};

export default useDashboardConfig;
