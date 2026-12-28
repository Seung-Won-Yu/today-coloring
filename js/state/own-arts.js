// 사용자가 올린 그림으로 만든 도안
(function() {
  const { OwnArt } = window;

  // onChange  목록이 바뀌었을 때. 그 도안에 칠한 기록도 함께 다시 읽어야 한다.
  function useOwnArts(flash, onChange) {
    const [arts, setArts] = React.useState(window.OWN_ARTWORKS);
    const [file, setFile] = React.useState(null);
    const inputRef = React.useRef(null);
    const fileRef = React.useRef(null);
    fileRef.current = file;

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
      file,
      inputRef,
      hasFile: () => Boolean(fileRef.current),
      pickFile: () => inputRef.current.click(),
      // 고른 그림을 받아 두었으면 true
      takeFile(input) {
        const [next] = input.files;
        // 같은 그림을 다시 골라도 알아차리도록 비워 둔다.
        input.value = "";
        if (!next) return false;
        fileRef.current = next;
        setFile(next);
        return true;
      },
      async add(made) {
        try {
          const own = await OwnArt.add(made);
          fileRef.current = null;
          setFile(null);
          return own;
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
