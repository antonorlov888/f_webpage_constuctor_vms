import * as React from 'react';
import type { ContactsBlock } from '../../../shared/blocks';

interface Props { block: ContactsBlock }

export function Contacts({ block }: Props): React.ReactElement {
  return (
    <section
      id={block.anchor_id}
      className={`ff-block ff-contacts ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-contacts-inner">
        <h2>Contacts</h2>
        <dl className="ff-contacts-list">
          {block.address ? (<><dt>Address</dt><dd>{block.address}</dd></>) : null}
          {block.phone ? (<><dt>Phone</dt><dd><a href={`tel:${block.phone}`}>{block.phone}</a></dd></>) : null}
          {block.email ? (<><dt>Email</dt><dd><a href={`mailto:${block.email}`}>{block.email}</a></dd></>) : null}
          {block.hours ? (<><dt>Hours</dt><dd>{block.hours}</dd></>) : null}
        </dl>
        {block.map_embed ? (
          <div
            className="ff-contacts-map"
            // map_embed is admin-provided raw HTML (e.g. <iframe>). TODO Phase 2: sanitize with DOMPurify.
            dangerouslySetInnerHTML={{ __html: block.map_embed }}
          />
        ) : null}
      </div>
    </section>
  );
}
