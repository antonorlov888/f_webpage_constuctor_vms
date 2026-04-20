import * as React from 'react';
import type { AnyBlock, SiteConfig } from '../../shared/blocks';
import { Navigation } from './blocks/Navigation';
import { Hero } from './blocks/Hero';
import { TextImage } from './blocks/TextImage';
import { Documents } from './blocks/Documents';
import { Footer } from './blocks/Footer';
import { Activity } from './blocks/Activity';
import { News } from './blocks/News';
import { Contacts } from './blocks/Contacts';
import { Accordion } from './blocks/Accordion';
import { Table } from './blocks/Table';
import { Divider } from './blocks/Divider';

interface AppProps {
  config: SiteConfig;
  assetUrl: (ref?: string) => string | undefined;
}

function renderBlock(block: AnyBlock, slug: string, assetUrl: AppProps['assetUrl']): React.ReactElement | null {
  switch (block.type) {
    case 'navigation': return <Navigation key={block.id} block={block} assetUrl={assetUrl} />;
    case 'hero':       return <Hero       key={block.id} block={block} assetUrl={assetUrl} />;
    case 'text_image': return <TextImage  key={block.id} block={block} assetUrl={assetUrl} />;
    case 'documents':  return <Documents  key={block.id} block={block} slug={slug} />;
    case 'footer':     return <Footer     key={block.id} block={block} />;
    case 'activity':   return <Activity   key={block.id} block={block} />;
    case 'news':       return <News       key={block.id} block={block} />;
    case 'contacts':   return <Contacts   key={block.id} block={block} />;
    case 'accordion':  return <Accordion  key={block.id} block={block} />;
    case 'table':      return <Table      key={block.id} block={block} />;
    case 'divider':    return <Divider    key={block.id} block={block} />;
    default:
      // Exhaustive guard — TypeScript should prevent this.
      return null;
  }
}

export function App({ config, assetUrl }: AppProps): React.ReactElement {
  const blocks = [...config.blocks]
    .filter((b) => b.visible !== false)
    .sort((a, b) => a.order - b.order);
  return (
    <>
      <a id="top" />
      {blocks.map((b) => renderBlock(b, config.slug, assetUrl))}
    </>
  );
}
