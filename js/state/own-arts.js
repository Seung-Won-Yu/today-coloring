// 내 도안: 골라 칠한 끝없는 도안과, 예전에 사진으로 만든 도안
(function() {
  const { OwnArt } = window;

  // onChange  목록이 바뀌었을 때. 그 도안에 칠한 기록도 함께 다시 읽어야 한다.
  function useOwnArts(flash, onChange) {
    const [arts, setArts] = React.useState(window.OWN_ARTWORKS);

    React.useEffect(() => {
      const refresh = () => {
        setArts(window.OWN_ARTWORKS);
        onChange();
      };
      const unsubscribe = OwnArt.subscribe(refresh);
      refresh();
      return unsubscribe;
    }, []);

    return {
      arts,
      async add(made) {
        try {
          return await OwnArt.add(made);
        } catch (error) {
          flash("도안을 저장하지 못했어요. 저장 공간을 확인해 주세요.");
          throw error;
        }
      },
      rename: (id, title) => OwnArt.rename(id, title).catch(() => flash("이름을 바꾸지 못했어요")),
      remove: (id) => OwnArt.remove(id),
      clear: () => OwnArt.clear()
    };
  }

  window.OwnArtState = { useOwnArts };
})();
