// 확인 창과 설정 창.
(function() {
  const e = React.createElement;
  const { Icon, BigButton } = window.UIComponents;

  const DIALOG_FOCUS_SELECTOR = [
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "a[href]",
    "[tabindex]:not([tabindex='-1'])"
  ].join(",");
  function getDialogFocusables(root) {
    if (!root) return [];
    return Array.from(root.querySelectorAll(DIALOG_FOCUS_SELECTOR)).filter((el) => {
      return !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true";
    });
  }

  function useDialogKeyboard(dialogRef, onClose) {
    const onCloseRef = React.useRef(onClose);
    onCloseRef.current = onClose;
    React.useEffect(() => {
      const previousFocus = document.activeElement;
      const focusTimer = window.setTimeout(() => {
        const focusables = getDialogFocusables(dialogRef.current);
        const target = focusables[0] || dialogRef.current;
        if (target && typeof target.focus === "function") target.focus();
      }, 0);
      const onKeyDown = (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCloseRef.current();
          return;
        }
        if (event.key !== "Tab") return;
        const focusables = getDialogFocusables(dialogRef.current);
        if (!focusables.length) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!dialogRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      };
      window.addEventListener("keydown", onKeyDown);
      return () => {
        window.clearTimeout(focusTimer);
        window.removeEventListener("keydown", onKeyDown);
        if (previousFocus && document.contains(previousFocus) && typeof previousFocus.focus === "function") {
          previousFocus.focus();
        }
      };
    }, []);
  }

  function ConfirmDialog({ title, message, confirmLabel = "확인", cancelLabel = "취소", danger = false, onConfirm, onCancel }) {
    const dialogRef = React.useRef(null);
    useDialogKeyboard(dialogRef, onCancel);
    return e("div", { className: "dialog-layer", role: "presentation", onClick: onCancel },
      e("section", { ref: dialogRef, tabIndex: -1, className: "dialog confirm-card", role: "dialog", "aria-modal": "true", "aria-label": title, onClick: (event) => event.stopPropagation() },
        e("h2", null, title),
        e("p", null, message),
        e("div", { className: "confirm-card__actions" },
          e(BigButton, { className: "confirm-card__btn", variant: "soft", onClick: onCancel }, cancelLabel),
          e(BigButton, { className: "confirm-card__btn", variant: danger ? "danger-solid" : "solid", onClick: onConfirm }, confirmLabel)
        )
      )
    );
  }

  // 아래에서 올라오는 창
  function SheetDialog({ title, onClose, children }) {
    const dialogRef = React.useRef(null);
    useDialogKeyboard(dialogRef, onClose);
    return e("div", { className: "dialog-layer dialog-layer--sheet", role: "presentation", onClick: onClose },
      e("section", { ref: dialogRef, tabIndex: -1, className: "dialog sheet", role: "dialog", "aria-modal": "true", "aria-label": title, onClick: (event) => event.stopPropagation() },
        e("header", null,
          e("h2", null, title),
          e("button", { type: "button", className: "icon-btn", onClick: onClose, "aria-label": "닫기" }, e(Icon, { name: "close", size: 24 }))
        ),
        children
      )
    );
  }

  const MORE_KEYS = [["되돌리기, 다시 실행", "⌘Z, ⇧⌘Z"], ["굵기", "[  ]"], ["두 색 바꾸기", "X"], ["대칭", "M"], ["번호 옮기기", "←  →"], ["크게, 작게, 전체", "+  −  0"], ["그림 옮기기", "스페이스 누른 채 끌기"], ["색 집기", "Alt 누른 채 누르기"]];
  function ShortcutDialog({ tools, onClose }) {
    const dialogRef = React.useRef(null);
    useDialogKeyboard(dialogRef, onClose);
    return e("div", { className: "dialog-layer", role: "presentation", onClick: onClose },
      e("section", { ref: dialogRef, tabIndex: -1, className: "dialog keys", role: "dialog", "aria-modal": "true", "aria-label": "단축키", onClick: (event) => event.stopPropagation() },
        e("header", null,
          e("h2", null, "단축키"),
          e("button", { type: "button", className: "icon-btn", onClick: onClose, "aria-label": "닫기" }, e(Icon, { name: "close", size: 24 }))
        ),
        e("dl", null, [...tools.map(({ name, key }) => [name, key.toUpperCase()]), ...MORE_KEYS].map(([name, key]) => e("div", { key: name }, e("dt", null, name), e("dd", null, key))))
      )
    );
  }

  // 내 도안의 이름을 바꾸거나 지운다.
  const TITLE_LIMIT = 20;
  function OwnArtDialog({ art, onRename, onDelete, onClose }) {
    const dialogRef = React.useRef(null);
    const [title, setTitle] = React.useState(art.title);
    useDialogKeyboard(dialogRef, onClose);
    const submit = (event) => {
      event.preventDefault();
      if (title.trim()) onRename(title.trim());
    };
    return e("div", { className: "dialog-layer", role: "presentation", onClick: onClose },
      e("form", { ref: dialogRef, tabIndex: -1, className: "dialog own-card", role: "dialog", "aria-modal": "true", "aria-label": "내 도안", onClick: (event) => event.stopPropagation(), onSubmit: submit },
        e("label", { className: "name-field" },
          e("h2", null, "도안 이름"),
          e("input", { type: "text", autoComplete: "off", value: title, maxLength: TITLE_LIMIT, enterKeyHint: "done", onChange: (event) => setTitle(event.target.value) })
        ),
        e("div", { className: "confirm-card__actions" },
          e(BigButton, { className: "confirm-card__btn", variant: "soft", onClick: onClose }, "취소"),
          e(BigButton, { className: "confirm-card__btn", type: "submit", disabled: !title.trim() }, "이름 저장")
        ),
        e(BigButton, { className: "own-card__delete", variant: "danger", onClick: onDelete }, "도안 삭제")
      )
    );
  }

  function SettingsToggle({ label, checked, onChange }) {
    return e("label", { className: "settings-toggle" },
      e("span", null, label),
      e("input", { type: "checkbox", checked, onChange: (event) => onChange(event.target.checked) }),
      e("span", { className: "settings-toggle__track", "aria-hidden": "true" })
    );
  }

  function SettingsRecord({ label, help, onClick, disabled }) {
    return e("button", { type: "button", className: "settings-record", onClick, disabled }, e("strong", null, label), e("span", null, help));
  }

  function SettingsDialog({ settings, onChange, onClose, progressCount, galleryCount, ownCount, onResetProgress, onDeleteAllRecords }) {
    const dialogRef = React.useRef(null);
    useDialogKeyboard(dialogRef, onClose);
    return e("div", { className: "dialog-layer", role: "presentation", onClick: onClose },
      e("section", { ref: dialogRef, tabIndex: -1, className: "dialog settings-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "settings-title", onClick: (event) => event.stopPropagation() },
        e("header", null,
          e("h2", { id: "settings-title" }, "설정"),
          e("button", { type: "button", className: "icon-btn", onClick: onClose, "aria-label": "설정 닫기" }, e(Icon, { name: "close", size: 24 }))
        ),
        e(SettingsToggle, { label: "칠하는 소리", checked: settings.sound, onChange: (sound) => onChange({ sound }) }),
        e(SettingsToggle, { label: "색이 번지는 움직임", checked: settings.paintFeedback, onChange: (paintFeedback) => onChange({ paintFeedback }) }),
        e("div", { className: "settings-records" },
          e(SettingsRecord, {
            label: "색칠 기록 초기화",
            help: progressCount > 0 ? `도안 ${progressCount}장을 처음 상태로 돌려요. 완성작은 그대로 남아요.` : "초기화할 색칠 기록이 없어요.",
            onClick: onResetProgress,
            disabled: progressCount === 0
          }),
          e(SettingsRecord, {
            label: "기록 전체 삭제",
            help: progressCount + galleryCount + ownCount > 0 ? "칠하던 그림, 완성작, 내 도안을 모두 비워요. 설정은 남아요." : "삭제할 기록이 없어요.",
            onClick: onDeleteAllRecords,
            disabled: progressCount + galleryCount + ownCount === 0
          })
        )
      )
    );
  }

  window.Dialogs = { ConfirmDialog, SheetDialog, ShortcutDialog, OwnArtDialog, SettingsDialog };
})();
