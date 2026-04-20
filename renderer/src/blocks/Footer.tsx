import * as React from 'react';
import type { FooterBlock } from '../../../shared/blocks';

interface Props { block: FooterBlock }

export function Footer({ block }: Props): React.ReactElement {
  return (
    <footer
      id={block.anchor_id}
      className={`ff-block ff-footer ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-footer-inner">
        {[block.col1, block.col2, block.col3].map((c, i) => (
          <div key={i} className="ff-footer-col">
            <h3>{c.heading}</h3>
            {/* TODO Phase 2: sanitize rich_text with DOMPurify before rendering. */}
            <div className="ff-rich-text" dangerouslySetInnerHTML={{ __html: c.rich_text }} />
          </div>
        ))}
      </div>
    </footer>
  );
}
