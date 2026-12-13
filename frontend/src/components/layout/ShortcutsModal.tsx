"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const SHORTCUTS = [
  { keys: ["/", "Alt+S"], description: "Focus table or global search input" },
  { keys: ["c"], description: "Create hosted zone or DNS record on active page" },
  { keys: ["?"], description: "Open keyboard shortcuts reference" },
  { keys: ["Esc"], description: "Close active modal, drawer, or header menu" },
];

export function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      title="Keyboard shortcuts"
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-3 text-[13px]">
        <p className="text-[var(--aws-text-secondary)]">
          Shortcuts are active when focus is outside text inputs and open dialogs.
        </p>
        <ul className="divide-y divide-[var(--aws-border-subtle)] rounded-[6px] border border-[var(--aws-border-default)]">
          {SHORTCUTS.map((item) => (
            <li
              key={item.description}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5"
            >
              <span className="text-[var(--aws-text-primary)]">{item.description}</span>
              <div className="flex items-center gap-1.5">
                {item.keys.map((key) => (
                  <kbd
                    key={key}
                    className="font-mono-tech rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] px-2 py-0.5 text-[11px] font-semibold text-[var(--aws-text-primary)]"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
