import * as React from 'react';
import type { DocumentsBlock } from '../../../shared/blocks';

interface Props { block: DocumentsBlock; slug: string }

function formatSize(n?: number): string {
  if (!n || !isFinite(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

// Each row links to the embedded PDF.js viewer under /_pdf/ with an ?id=<docId> param.
// The viewer itself calls /pdf-stream?t=...&id=...&slug=... after fetching a token.
export function Documents({ block }: Props): React.ReactElement {
  return (
    <section
      id={block.anchor_id}
      className={`ff-block ff-documents ff-pad-${block.style.padding}`}
      style={block.style.bg_color ? { backgroundColor: block.style.bg_color } : undefined}
    >
      <div className="ff-documents-inner">
        <h2>{block.title}</h2>
        <ul className="ff-documents-list">
          {block.rows.map((r) => {
            const viewerUrl = `/_pdf/viewer.html?id=${encodeURIComponent(r.id)}`;
            return (
              <li key={r.id} className="ff-document-row">
                <a href={viewerUrl} rel="noopener">
                  <span className="ff-document-title">{r.title}</span>
                  {r.date ? <span className="ff-document-date"> {r.date}</span> : null}
                  {r.size ? <span className="ff-document-size"> {formatSize(r.size)}</span> : null}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
