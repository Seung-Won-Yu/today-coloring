// 확인 창과 설정 창.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;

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

  function ConfirmDialog({ title, message, confirmLabel = "확인", cancelLabel = "취소", danger = false, icon, onConfirm, onCancel }) {
    const dialogRef = React.useRef(null);
    const iconName = icon || (danger ? "trash" : "check");
    useDialogKeyboard(dialogRef, onCancel);
    return e("div", { className: "confirm-layer", role: "presentation", onClick: onCancel },
      e("section", { ref: dialogRef, tabIndex: -1, className: "confirm-card", role: "dialog", "aria-modal": "true", "aria-label": title, onClick: (event) => event.stopPropagation() },
        e("div", { className: "confirm-card__icon " + (danger ? "confirm-card__icon--danger" : "") },
          e(Icon, { name: iconName, size: 24 })
        ),
        e("h2", { className: "confirm-card__title" }, title),
        e("p", { className: "confirm-card__message" }, message),
        e("div", { className: "confirm-card__actions" },
          e("button", { type: "button", className: "confirm-card__btn confirm-card__btn--ghost", onClick: onCancel }, cancelLabel),
          e("button", { type: "button", className: "confirm-card__btn " + (danger ? "confirm-card__btn--danger" : "confirm-card__btn--primary"), onClick: onConfirm }, confirmLabel)
        )
      )
    );
  }
  const FONT_SCALE_OPTIONS = [
    { label: "보통", value: 1 },
    { label: "크게", value: 1.12 },
    { label: "아주 크게", value: 1.24 }
  ];
  const THEME_OPTIONS = [
    { label: "기본", value: "따뜻" },
    { label: "차분", value: "차분" },
    { label: "고대비", value: "고대비" }
  ];

  function SettingsDialog({ settings, onChange, onClose, progressCount = 0, galleryCount = 0, onResetProgress, onDeleteAllRecords }) {
    const dialogRef = React.useRef(null);
    const fontScale = settings && settings.fontScale ? settings.fontScale : 1;
    const theme = settings && settings.theme ? settings.theme : "따뜻";
    const paintFeedback = !settings || settings.paintFeedback !== false;
    useDialogKeyboard(dialogRef, onClose);
    return e("div", { className: "confirm-layer settings-layer", role: "presentation", onClick: onClose },
      e("section", { ref: dialogRef, tabIndex: -1, className: "settings-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "settings-title", onClick: (event) => event.stopPropagation() },
        e("div", { className: "settings-card__top" },
          e("h2", { id: "settings-title", className: "settings-card__title" }, "설정"),
          e("button", { type: "button", className: "settings-card__close", onClick: onClose, "aria-label": "설정 닫기" },
            e(Icon, { name: "check", size: 20 })
          )
        ),
        e("fieldset", { className: "settings-field" },
          e("legend", null, "글씨 크기"),
          e("div", { className: "settings-segment", role: "group", "aria-label": "글씨 크기" },
            FONT_SCALE_OPTIONS.map((option) => {
              const selected = Math.abs(fontScale - option.value) < 0.001;
              return e("button", {
                key: option.value,
                type: "button",
                className: "settings-segment__btn" + (selected ? " settings-segment__btn--on" : ""),
                "aria-pressed": selected,
                onClick: () => onChange({ fontScale: option.value })
              }, option.label);
            })
          )
        ),
        e("fieldset", { className: "settings-field" },
          e("legend", null, "화면 색감"),
          e("div", { className: "settings-segment", role: "group", "aria-label": "화면 색감" },
            THEME_OPTIONS.map((option) => {
              const selected = theme === option.value;
              return e("button", {
                key: option.value,
                type: "button",
                className: "settings-segment__btn" + (selected ? " settings-segment__btn--on" : ""),
                "aria-pressed": selected,
                onClick: () => onChange({ theme: option.value })
              }, option.label);
            })
          )
        ),
        e("fieldset", { className: "settings-field" },
          e("legend", null, "색칠 반응"),
          e("label", { className: "settings-toggle" },
            e("span", { className: "settings-toggle__text" }, "표시"),
            e("input", {
              className: "settings-toggle__input",
              type: "checkbox",
              checked: paintFeedback,
              onChange: (event) => onChange({ paintFeedback: event.target.checked })
            }),
            e("span", { className: "settings-toggle__track", "aria-hidden": "true" },
              e("span", { className: "settings-toggle__thumb" })
            )
          )
        ),
        e("p", { className: "settings-preview", "aria-live": "polite" }, "오늘의 색칠"),
        e("div", { className: "settings-danger-zone" },
          e("fieldset", { className: "settings-field settings-field--danger" },
            e("legend", null, "도안 기록"),
            e("button", {
              type: "button",
              className: "settings-reset",
              onClick: onResetProgress,
              disabled: progressCount <= 0
            },
              e("span", { className: "settings-reset__icon", "aria-hidden": "true" }, e(Icon, { name: "reset", size: 19 })),
              e("span", { className: "settings-reset__copy" },
                e("strong", null, "색칠 기록 초기화"),
                e("small", null, progressCount > 0 ? progressCount + "개 도안을 처음 상태로 돌려요" : "초기화할 색칠 기록이 없어요")
              )
            ),
            e("p", { className: "settings-help" }, "갤러리에 보관한 완성 작품은 유지돼요.")
          ),
          e("fieldset", { className: "settings-field settings-field--danger" },
            e("legend", null, "전체 기록"),
            e("button", {
              type: "button",
              className: "settings-reset settings-reset--danger",
              onClick: onDeleteAllRecords,
              disabled: progressCount + galleryCount <= 0
            },
              e("span", { className: "settings-reset__icon", "aria-hidden": "true" }, e(Icon, { name: "trash", size: 19 })),
              e("span", { className: "settings-reset__copy" },
                e("strong", null, "기록 전체 삭제"),
                e("small", null, progressCount + galleryCount > 0 ? "진행 작품과 갤러리를 모두 비워요" : "삭제할 기록이 없어요")
              )
            ),
            e("p", { className: "settings-help" }, "설정값은 유지돼요.")
          )
        )
      )
    );
  }

  window.Dialogs = { useDialogKeyboard, ConfirmDialog, SettingsDialog };
})();
