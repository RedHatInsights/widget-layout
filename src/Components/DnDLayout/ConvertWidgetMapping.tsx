import React from 'react';
import { Skeleton } from '@patternfly/react-core';
import { CogsIcon } from '@patternfly/react-icons';
import { WidgetMapping } from '@patternfly/widgetized-dashboard';
import { ScalprumComponent } from '@scalprum/react-core';
import { WidgetMapping as ScalprumWidgetMapping } from '../../api/dashboard-templates';
import HeaderIcon from '../Icons/HeaderIcon';
import { FeoMessages, overlayField, overlayWidgetTitle } from '../../shared/feoLocalization';
import './WidgetSkeleton.scss';

/**
 * Adapter to convert Scalprum WidgetMapping to PatternFly WidgetMapping.
 * Maps icon strings to React elements, sets scoped class names, and
 * wraps widget content in ScalprumComponent for remote module loading.
 */
const convertWidgetMapping = (scalprumMapping: ScalprumWidgetMapping, messages?: FeoMessages): WidgetMapping => {
  const result: WidgetMapping = {};

  Object.keys(scalprumMapping).forEach((widgetType) => {
    const scalprumWidget = scalprumMapping[widgetType];
    const { config, i18nKey } = scalprumWidget;
    const headerLink = config?.headerLink;
    const scopedWidgetType = `${scalprumWidget.scope}-${widgetType}`;
    result[widgetType] = {
      defaults: scalprumWidget.defaults,
      config: {
        title: overlayWidgetTitle(config?.title, i18nKey, messages),
        icon: config?.icon ? <HeaderIcon icon={config.icon} /> : <CogsIcon />,
        headerLink: headerLink && { ...headerLink, title: overlayField(headerLink.title, i18nKey, 'headerLink.title', messages) },
        wrapperProps: { className: scalprumWidget.scope },
        cardBodyProps: { className: scopedWidgetType },
      },
      renderWidget: (_widgetId: string) => (
        <ScalprumComponent
          fallback={<Skeleton shape="square" width="100%" height="100%" />}
          scope={scalprumWidget.scope}
          module={scalprumWidget.module}
          importName={scalprumWidget.importName}
        />
      ),
    };
  });

  return result;
};

export default convertWidgetMapping;
