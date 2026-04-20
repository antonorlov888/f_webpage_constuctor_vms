import * as React from 'react';
import type { NewsBlock } from '../../../shared/blocks';

interface Props { block: NewsBlock }

export function News({ block }: Props): React.ReactElement {
  return (
    <section
      id={block.anchor_id}
      className={`ff-block ff-news ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-news-inner">
        <h2>{block.title}</h2>
        <ul className="ff-news-list">
          {block.rows.map((r, i) => (
            <li key={i} className="ff-news-row">
              <span className="ff-news-date">{r.date}</span>
              <a className="ff-news-link" href={r.external_link} target="_blank" rel="noopener noreferrer">
                {r.summary}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
