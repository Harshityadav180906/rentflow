import { useEffect, useId, useRef } from 'react';
import { IconClose } from './Icons';

/**
 * Accessible native <dialog> modal following modern web standards.
 * Includes Safari light-dismiss fallback when `closedby` is unsupported.
 */
export default function Modal({
  open,
  onClose,
  title,
  wide = false,
  footer = null,
  children,
}) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose?.();
    };

    dialog.addEventListener('close', handleClose);

    // Light-dismiss pointer fallback when browser lacks HTMLDialogElement.prototype.closedBy
    let cleanupFallback = () => {};
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e) => { pressedOutside = isOutside(e); };
      const onUp = (e) => {
        if (pressedOutside && isOutside(e) && dialog.open) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupFallback();
    };
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={`rf-modal${wide ? ' wide' : ''}`}
      aria-labelledby={titleId}
      closedby="any"
    >
      <div className="modal-header">
        <h1 id={titleId} className="modal-title">{title}</h1>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => ref.current?.close()}
          aria-label="Close modal"
        >
          <IconClose size={18} />
        </button>
      </div>
      <div className="modal-body">{open ? children : null}</div>
      {footer ? <div className="modal-footer">{footer}</div> : null}
    </dialog>
  );
}
