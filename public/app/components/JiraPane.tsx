import { useJiraCard } from "../hooks/useJiraCard.ts";
import { formatDate, formatRelative } from "../lib/format.ts";
import type { JiraCard, JiraComment, JiraStatusCategory } from "../lib/types.ts";

const STATUS_COLOR: Record<JiraStatusCategory, string> = {
  new: "#888",
  indeterminate: "#e8b948",
  done: "#70c4a3",
  unknown: "#555",
};

export function JiraPane({ cardId }: { cardId: string }) {
  const state = useJiraCard(cardId);

  if (state.status === "idle" || state.status === "loading") {
    return <Section label="Jira"><div className="k-muted">loading {cardId}…</div></Section>;
  }
  if (state.status === "error") {
    return (
      <Section label="Jira">
        <div className="k-error">failed to load {cardId}</div>
        <pre className="k-error-msg">{state.message}</pre>
      </Section>
    );
  }

  return <JiraBody card={state.card} />;
}

function JiraBody({ card }: { card: JiraCard }) {
  return (
    <>
      <Section>
        {card.parent && (
          <div className="k-parent">
            {card.parent.key} · {card.parent.summary}
          </div>
        )}
        <h1 className="k-summary">{card.summary || "—"}</h1>
        <a className="k-link" href={card.url} target="_blank" rel="noreferrer">
          {card.url.replace(/^https?:\/\//, "")}
        </a>
      </Section>

      <Section label="Status">
        <div className="k-status">
          <span
            className="k-status-dot"
            style={{ background: STATUS_COLOR[card.statusCategory] }}
          />
          <span className="k-status-text">{card.status}</span>
          <span className="k-status-cat">{card.statusCategory}</span>
        </div>
      </Section>

      <Section label="Details">
        <dl className="k-details">
          <Row label="Assignee" value={card.assignee ?? "—"} />
          <Row label="Reporter" value={card.reporter ?? "—"} />
          <Row label="Type"     value={card.issueType ?? "—"} />
          <Row label="Priority" value={card.priority ?? "—"} />
          <Row
            label="Labels"
            value={
              card.labels.length === 0
                ? "—"
                : card.labels.map((l) => (
                    <span key={l} className="k-tag">{l}</span>
                  ))
            }
          />
          <Row label="Created" value={<span className="k-mono">{formatDate(card.created)}</span>} />
          <Row label="Updated" value={<span className="k-mono">{formatDate(card.updated)}</span>} />
        </dl>
      </Section>

      {card.description.trim() && (
        <Section label="Description">
          <div className="k-prose">{renderAdfText(card.description)}</div>
        </Section>
      )}

      <Section label={`Activity · ${card.comments.length}`}>
        {card.comments.length === 0 ? (
          <div className="k-muted">no comments</div>
        ) : (
          <ul className="k-comments">
            {card.comments.map((c, i) => (
              <CommentRow key={`${c.created}-${i}`} comment={c} />
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

/** A full-width band with an uppercase micro-label on top and content below. */
function Section({
  label,
  children,
}: {
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="k-section">
      {label && <div className="k-section-label">{label}</div>}
      <div className="k-section-body">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt className="k-row-label">{label}</dt>
      <dd className="k-row-value">{value}</dd>
    </>
  );
}

function CommentRow({ comment }: { comment: JiraComment }) {
  return (
    <li className="k-comment">
      <div className="k-comment-head">
        <span className="k-comment-author">{comment.author}</span>
        <span className="k-comment-time" title={formatDate(comment.created)}>
          {formatRelative(comment.created)}
        </span>
      </div>
      <div className="k-comment-body">{renderAdfText(comment.body)}</div>
    </li>
  );
}

function renderAdfText(raw: string): React.ReactNode {
  const text = raw.trim();
  if (!text) return null;
  const blocks = text.split(/\n{2,}/);
  return blocks.map((block, i) => {
    if (/^\s*[•\-]\s/.test(block)) {
      const items = block.split(/\n/).filter(Boolean);
      return (
        <ul key={i} className="k-bullets">
          {items.map((item, j) => (
            <li key={j}>{item.replace(/^\s*[•\-]\s*/, "")}</li>
          ))}
        </ul>
      );
    }
    return <p key={i} className="k-p">{block}</p>;
  });
}
