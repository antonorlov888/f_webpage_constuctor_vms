import * as React from 'react';
import type { NavigationBlock } from '../../../shared/blocks';

interface Props { block: NavigationBlock; assetUrl: (ref?: string) => string | undefined }

export function Navigation({ block, assetUrl }: Props): React.ReactElement {
  const logo = assetUrl(block.logo_ref);
  return (
    <nav
      id={block.anchor_id}
      className={`ff-block ff-navigation ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-nav-inner">
        <a className="ff-nav-brand" href="#top">
          {logo ? <img src={logo} alt={block.title} className="ff-nav-logo" /> : null}
          <span className="ff-nav-title">{block.title}</span>
        </a>
        <ul className="ff-nav-menu">
          {block.menu.map((m, i) => (
            <li key={i}><a href={`#${m.anchor}`}>{m.label}</a></li>
          ))}
        </ul>
        {block.phone ? <a className="ff-nav-phone" href={`tel:${block.phone}`}>{block.phone}</a> : null}
      </div>
    </nav>
  );
}
