import * as React from 'react';
import type { ActivityBlock } from '../../../shared/blocks';

interface Props { block: ActivityBlock }

export function Activity({ block }: Props): React.ReactElement {
  return (
    <section
      id={block.anchor_id}
      className={`ff-block ff-activity ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-activity-inner">
        <h2>{block.heading}</h2>
        {/* TODO Phase 2: sanitize rich_text with DOMPurify before rendering. */}
        <div className="ff-rich-text" dangerouslySetInnerHTML={{ __html: block.rich_text }} />
        {block.bullets.length ? (
          <ul className="ff-activity-bullets">
            {block.bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
