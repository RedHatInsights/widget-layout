import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  Flex,
  Gallery,
  GalleryItem,
  Icon,
  PageSection,
  Split,
  SplitItem,
  Title,
  Tooltip,
} from '@patternfly/react-core';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import React from 'react';
import { drawerExpandedAtom } from '../../state/drawerExpandedAtom';
import { CloseIcon, GripVerticalIcon } from '@patternfly/react-icons';
import { currentDropInItemAtom } from '../../state/currentDropInItemAtom';
import { widgetMappingAtom } from '../../state/widgetMappingAtom';
import HeaderIcon from '../Icons/HeaderIcon';
import { WidgetConfiguration } from '../../api/dashboard-templates';
import { currentlyUsedWidgetsAtom } from '../../state/currentlyUsedWidgetsAtom';
import { FormattedMessage, defineMessages, useIntl } from 'react-intl';
import { overlayWidgetTitle, useChromeWithFeoMessages } from '../../shared/feoLocalization';
import './WidgetDrawer.scss';

const messages = defineMessages({
  moveWidget: {
    id: 'widgetLayout.drawer.moveWidget',
    description: 'Move widget tooltip',
    defaultMessage: 'Move widget',
  },
  drawerTitle: {
    id: 'widgetLayout.drawer.drawerTitle',
    description: 'Widget drawer usage instructions',
    defaultMessage:
      'Add new and previously removed widgets by clicking the {gripIcon} icon, then drag and drop to a new location. Drag the corners of the cards to resize widgets.',
  },
});

export type AddWidgetDrawerProps = React.PropsWithChildren<{
  dismissible?: boolean;
}>;

const WidgetWrapper = ({ widgetType, config, title }: { widgetType: string; config?: WidgetConfiguration; title?: string }) => {
  const intl = useIntl();
  const setDropInItem = useSetAtom(currentDropInItemAtom);
  const headerActions = (
    <Tooltip content={<p>{intl.formatMessage(messages.moveWidget)}</p>}>
      <Icon className="pf-v6-u-pt-md widg-c-drawer__drag-handle">
        <GripVerticalIcon style={{ fill: 'var(--pf-t--global--icon--color--regular)' }} />
      </Icon>
    </Tooltip>
  );
  return (
    <Card
      onDragStart={(e) => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        const nodeRect = e.target.getBoundingClientRect();

        if (e.dataTransfer) {
          e.dataTransfer.setDragImage(
            e.target as HTMLDivElement,
            // mess with this to set the drag image and proper mouse position
            e.clientX - nodeRect.left,
            e.clientY - nodeRect.top
          );
        }

        if (e.dataTransfer) {
          e.dataTransfer.setData('text', widgetType);
        }

        setDropInItem(widgetType);
      }}
      onDragEnd={() => setDropInItem(undefined)}
      // eslint-disable-next-line react/no-unknown-property
      unselectable="on"
      draggable={true}
      className="grid-tile"
      ouiaId={`add-widget-card-${config?.title || widgetType}`}
    >
      <CardHeader className="pf-v6-u-py-md widg-c-drawer__header" actions={{ actions: headerActions }}>
        <Flex className="pf-v6-u-flex-direction-row pf-v6-u-flex-nowrap">
          <div className="pf-v6-u-align-self-flex-start widg-c-icon--header pf-v6-u-mr-sm">
            <HeaderIcon icon={config?.icon} />
          </div>
          <CardTitle className="pf-v6-u-align-self-flex-start">{title || widgetType}</CardTitle>
        </Flex>
      </CardHeader>
    </Card>
  );
};

const AddWidgetDrawer = ({ children }: AddWidgetDrawerProps) => {
  const [isOpen, toggleOpen] = useAtom(drawerExpandedAtom);
  const widgetMapping = useAtomValue(widgetMappingAtom);
  const { feoMessages } = useChromeWithFeoMessages();
  const currentlyUsedWidgets = useAtomValue(currentlyUsedWidgetsAtom);

  const filteredWidgetMapping = Object.entries(widgetMapping).filter(([type]) => !currentlyUsedWidgets.includes(type));

  const panelContent = (
    <PageSection hasBodyWrapper={false} className="widg-c-page__main-section--drawer">
      <Split className="widg-l-split--add-widget pf-v6-u-align-items-center">
        <SplitItem isFilled>
          <Title headingLevel="h2" size="md">
            <FormattedMessage {...messages.drawerTitle} values={{ gripIcon: <GripVerticalIcon /> }} />
          </Title>
        </SplitItem>
        <SplitItem className="pf-v6-u-align-self-flex-start">
          <Button
            variant="plain"
            onClick={() => {
              toggleOpen((prev) => !prev);
            }}
            icon={<CloseIcon />}
          />
        </SplitItem>
      </Split>
      <Gallery className="widg-l-gallery pf-v6-u-pt-sm" hasGutter>
        {filteredWidgetMapping.map(([type, { config, i18nKey }]) => {
          const title = overlayWidgetTitle(config?.title, i18nKey, feoMessages);
          return (
            <GalleryItem key={type}>
              <WidgetWrapper widgetType={type} config={config} title={title} />
            </GalleryItem>
          );
        })}
      </Gallery>
    </PageSection>
  );
  return (
    <>
      {isOpen ? <div>{panelContent}</div> : null}
      {children}
    </>
  );
};

export default AddWidgetDrawer;
