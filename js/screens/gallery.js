// 보관한 작품 목록과 작품 보기.
(function() {
  const e = React.createElement;
  const { Icon, BigButton } = window.UIComponents;
  const { ArtworkImage, PreviewImage, PaintedThumb, CanvasArt } = window.ArtworkView;

  const findArtwork = (id) => window.ARTWORKS.find((art) => art.id === id);
  const renderThumb = (item) => e(PaintedThumb, { art: findArtwork(item.artId), fills: item.fills, src: item.snapshotDataUrl });

  function GalleryScreen({ items, onBack, onView, onPick }) {
    const [latest] = items;
    const suggestions = window.ARTWORKS.slice(0, 3);
    return e("div", { className: "screen gallery " + (latest ? "gallery--filled" : "gallery--empty") },
      e("header", { className: "appbar" },
        e("div", { className: "appbar__brand" },
          e("span", { className: "appbar__logo" }, e(Icon, { name: "star", size: 24, color: "#fff" })),
          e("h1", null, "내 갤러리")
        ),
        e("button", { type: "button", className: "appbar__action", onClick: onBack },
          e(Icon, { name: "grid", size: 22 }),
          e("span", null, "작품")
        )
      ),
      e("section", { className: "gallery-summary", "aria-label": "갤러리 요약" },
        e("div", { className: "gallery-summary__thumb", "aria-hidden": "true" }, latest ? renderThumb(latest) : e(ArtworkImage, { art: suggestions[0] })),
        e("div", { className: "gallery-summary__copy" },
          e("span", { className: "gallery-summary__eyebrow" }, latest ? "최근 보관" : "준비 중"),
          e("h2", null, latest ? findArtwork(latest.artId).title : "첫 작품 준비"),
          e("p", null, latest ? "완성작 " + items.length + "점을 보관 중이에요." : "보관하면 여기서 다시 볼 수 있어요.")
        ),
        e("div", { className: "gallery-summary__count" }, items.length, "점")
      ),
      !latest ? e("div", { className: "empty empty--gallery" },
        e("div", { className: "empty-gallery__copy" },
          e("div", { className: "empty__art" }, e(ArtworkImage, { art: suggestions[0] })),
          e("p", { className: "empty__title" }, "아직 보관한 작품이 없어요"),
          e("p", { className: "empty__sub" }, "마음에 드는 도안을 골라 첫 작품을 완성해보세요."),
          e(BigButton, { icon: "plus", onClick: onBack }, "작품 고르기")
        ),
        e("div", { className: "empty-gallery__suggestions", role: "group", "aria-label": "추천 도안" },
          suggestions.map((art) => e("button", { key: art.id, type: "button", className: "empty-gallery__suggestion", onClick: () => onPick(art.id) },
            e("span", { className: "empty-gallery__thumb" }, e(ArtworkImage, { art })),
            e("span", { className: "empty-gallery__title" }, art.title)
          ))
        )
      ) : e("div", { className: "cardgrid" }, items.map((item) => {
        const { title } = findArtwork(item.artId);
        return e("button", { key: item.id, type: "button", className: "artcard gallery-card", onClick: () => onView(item), "aria-label": title + " 보기" },
          e("div", { className: "artcard__thumb" }, renderThumb(item)),
          e("div", { className: "artcard__body gallery-card__body" },
            e("div", null,
              e("div", { className: "artcard__label" }, title),
              e("div", { className: "artcard__date" }, new Date(item.date).toLocaleDateString("ko-KR", { month: "short", day: "numeric" }))
            )
          )
        );
      }))
    );
  }

  function ViewScreen({ item, onBack, onSave, onRecolor, onDelete }) {
    const art = findArtwork(item.artId);
    return e("div", { className: "screen completion completion--view" },
      e("div", { className: "completion__inner" },
        e("div", { className: "completion__header" },
          e("p", { className: "completion__eyebrow" }, art.title),
          e("h2", { className: "completion__title" }, new Date(item.date).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" }), " 완성"),
          e("div", { className: "completion__certificate completion__certificate--view", "aria-label": "갤러리 작품 정보" },
            e("span", null, "보관 작품"),
            e("strong", null, art.title),
            e("small", null, item.fills.length, "번의 색칠 기록")
          )
        ),
        e("div", { className: "completion__art-stage" },
          // 목록용 미리보기를 먼저 보여 주고, 선명한 그림이 준비되면 바꿔 끼운다.
          e("div", { className: "completion__frame" },
            item.snapshotDataUrl && e(PreviewImage, { src: item.snapshotDataUrl }),
            e(CanvasArt, { art, fills: item.fills })
          )
        ),
        e("div", { className: "completion__actions" },
          e("div", { className: "completion__btns" },
            e("div", { className: "completion__row" },
              e(BigButton, { icon: "save", onClick: onSave }, "이미지 저장"),
              e(BigButton, { icon: "trash", onClick: onDelete, variant: "danger" }, "삭제")
            ),
            e("div", { className: "completion__row" },
              e(BigButton, { onClick: onBack, variant: "ghost" }, "보관함으로"),
              e(BigButton, { onClick: onRecolor, variant: "soft" }, "다시 색칠")
            )
          )
        )
      )
    );
  }

  window.GalleryScreens = { GalleryScreen, ViewScreen };
})();
