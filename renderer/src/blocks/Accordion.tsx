import * as React from 'react';
import type { AccordionBlock } from '../../../shared/blocks';

interface Props { block: AccordionBlock }

// Static HTML <details>/<summary> — no JS required, keyboard-accessible.
export function Accordion({ block }: Props): React.ReactElement {
  return (
    <section
      id={block.anchor_id}
      className={`ff-block ff-accordion ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-accordion-inner">
        <h2>{block.title}</h2>
        <div className="ff-accordion-items">
          {block.items.map((it, i) => (
            <details key={i} className="ff-accordion-item">
              <summary>{it.question}</summary>
              {/* TODO Phase 2: sanitize answer with DOMPurify before rendering. */}
              <div className="ff-rich-text" dangerouslySetInnerHTML={{ __html: it.answer }} />
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
