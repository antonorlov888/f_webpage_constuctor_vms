// shared/blocks.ts — CANONICAL. Admin repo has a byte-identical copy.

export const SCHEMA_VERSION = 1;

export type Padding = 'sm' | 'md' | 'lg';
export type ImageLayout = 'image-left' | 'image-right';

export interface BlockBase {
  id: string;
  type: string;
  order: number;
  anchor_id: string;
  visible: boolean;
  style: { bg_color?: string; padding: Padding };
}

export interface NavigationBlock extends BlockBase {
  type: 'navigation';
  logo_ref?: string;
  title: string;
  menu: { label: string; anchor: string }[];
  phone?: string;
}

export interface HeroBlock extends BlockBase {
  type: 'hero';
  title: string;
  legal_subtitle?: string;
  bg_image_ref?: string;
  bg_color?: string;
}

export interface TextImageBlock extends BlockBase {
  type: 'text_image';
  heading: string;
  rich_text: string;
  image_ref?: string;
  layout: ImageLayout;
}

export interface DocumentRow {
  id: string;
  title: string;
  file_ref: string;
  date?: string;
  size?: number;
  mime: 'application/pdf';  // PDF ONLY — enforced at all layers
}

export interface DocumentsBlock extends BlockBase {
  type: 'documents';
  title: string;
  rows: DocumentRow[];
}

export interface FooterBlock extends BlockBase {
  type: 'footer';
  col1: { heading: string; rich_text: string };
  col2: { heading: string; rich_text: string };
  col3: { heading: string; rich_text: string };
}

export interface ActivityBlock extends BlockBase {
  type: 'activity';
  heading: string;
  rich_text: string;
  bullets: string[];
}

export interface NewsRow { date: string; summary: string; external_link: string }
export interface NewsBlock extends BlockBase {
  type: 'news';
  title: string;
  rows: NewsRow[];
}

export interface ContactsBlock extends BlockBase {
  type: 'contacts';
  address?: string;
  phone?: string;
  email?: string;
  hours?: string;
  map_embed?: string;
}

export interface AccordionItem { question: string; answer: string }
export interface AccordionBlock extends BlockBase {
  type: 'accordion';
  title: string;
  items: AccordionItem[];
}

export interface TableBlock extends BlockBase {
  type: 'table';
  title: string;
  columns: { label: string; key: string }[];
  rows: Record<string, string>[];
}

export interface DividerBlock extends BlockBase {
  type: 'divider';
  height: 'sm' | 'md' | 'lg';
  hairline: boolean;
}

export type AnyBlock =
  | NavigationBlock | HeroBlock | TextImageBlock | DocumentsBlock
  | FooterBlock | ActivityBlock | NewsBlock | ContactsBlock
  | AccordionBlock | TableBlock | DividerBlock;

export interface SiteConfig {
  slug: string;
  schema_version: number;  // must equal SCHEMA_VERSION
  version: number;          // incremented on each deploy by host
  created_at: string;
  updated_at: string;
  blocks: AnyBlock[];
}
