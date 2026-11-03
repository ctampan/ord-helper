import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { VERSION_NOTICE_KEY } from "../logic/data";
import styles from "./NewVersionModal.module.css";

interface Props {
  currentVersion: string;
  latestVersion: string;
  onDismiss: () => void;
  onUseLatest: () => void;
}

export function NewVersionModal({ currentVersion, latestVersion, onDismiss, onUseLatest }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    localStorage.setItem(VERSION_NOTICE_KEY, latestVersion);
    return () => element.close();
  }, [latestVersion]);

  return createPortal(
    <dialog ref={dialog} className={styles.modal} aria-labelledby="new-version-title"
      aria-describedby="new-version-description"
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([disabled])");
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}>
      <div className={styles.content}>
        <h2 id="new-version-title">New game version available</h2>
        <p id="new-version-description">ORDR {latestVersion} is available. You are using {currentVersion}.
          Your selected version will stay active unless you choose to switch.</p>
        <div className={styles.actions}>
          <button type="button" autoFocus onClick={onDismiss}>Keep current version</button>
          <button type="button" onClick={onUseLatest}>Use latest version</button>
        </div>
      </div>
    </dialog>, document.body,
  );
}
