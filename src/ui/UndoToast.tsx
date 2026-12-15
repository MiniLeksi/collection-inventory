// "Deleted … Undo" for 10 seconds after a delete (F1, decision 36).
interface Props {
  title: string;
  onUndo: () => void;
}

export function UndoToast({ title, onUndo }: Props) {
  return (
    <div className="toast" role="status">
      <span>Deleted “{title}”.</span>
      <button type="button" className="button button--on-dark" onClick={onUndo}>
        Undo
      </button>
    </div>
  );
}
