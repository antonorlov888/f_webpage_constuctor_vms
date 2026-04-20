import * as React from 'react';
import type { TextImageBlock } from '../../../shared/blocks';

interface Props { block: TextImageBlock; assetUrl: (ref?: string) => string | undefined }

export function TextImage({ block, assetUrl }: Props): React.ReactElement {
  const img = assetUrl(block.image_ref);
  return (
    <section
      id={block.anchor_id}
      className={`ff-block ff-text-image ff-layout-${block.layout} ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-text-image-inner">
        <div className="ff-text-image-text">
          <h2>{block.heading}</h2>
          {/* TODO Phase 2: sanitize rich_text with DOMPurify before rendering. */}
          <div className="ff-rich-text" dangerouslySetInnerHTML={{ __html: block.rich_text }} />
        </div>
        {img ? (
          <div className="ff-text-image-image">
            <img src={img} alt={block.heading} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
