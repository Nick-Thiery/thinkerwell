import { useId, type ReactNode } from 'react';
import { Button, Icon } from '../components/ds';
import './SuggestionCard.css';

/**
 * One suggestion: what it offers, a button to take it, "No thanks", and
 * why it was suggested, folded away. Lavender, the colour of help; never
 * lemon or red, and never a number about the learner.
 */
export function SuggestionCard({
  message,
  take,
  decline,
  why,
  whyLabel,
  onTake,
  onDecline,
  children,
}: {
  message: ReactNode;
  /** More about the suggestion, under the message (a lesson's name, another lesson to try). */
  children?: ReactNode;
  take: string;
  decline: string;
  why: ReactNode;
  whyLabel: string;
  onTake: () => void;
  onDecline: () => void;
}) {
  const messageId = useId();
  return (
    <aside className="tw-suggestion" aria-labelledby={messageId}>
      <Icon name="Lightbulb" size={22} className="tw-suggestion-icon" />
      <div className="tw-suggestion-body">
        <p id={messageId} className="tw-suggestion-message">
          {message}
        </p>
        {children}
        <div className="tw-suggestion-actions">
          <Button variant="secondary" onClick={onTake}>
            {take}
          </Button>
          <Button variant="ghost" onClick={onDecline}>
            {decline}
          </Button>
        </div>
        <details className="tw-suggestion-why">
          <summary>{whyLabel}</summary>
          <p>{why}</p>
        </details>
      </div>
    </aside>
  );
}
