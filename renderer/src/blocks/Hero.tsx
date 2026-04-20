import * as React from 'react';
import type { HeroBlock } from '../../../shared/blocks';

interface Props { block: HeroBlock; assetUrl: (ref?: string) => string | undefined }

export function Hero({ block, assetUrl }: Props): React.ReactElement {
  const bg = assetUrl(block.bg_image_ref);
  const style: React.CSSProperties = {};
  if (block.bg_color) style.backgroundColor = block.bg_color;
  if (bg) style.backgroundImage = `url("${bg}")`;
  return (
    <section
      id={block.anchor_id}
      className={`ff-block ff-hero ff-pad-${block.style.padding}`}
      style={style}
    >
      <div className="ff-hero-inner">
        <h1 className="ff-hero-title">{block.title}</h1>
        {block.legal_subtitle ? (
          <p className="ff-hero-subtitle">{block.legal_subtitle}</p>
        ) : null}
      </div>
    </section>
  );
}
