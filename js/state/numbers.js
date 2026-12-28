// "번호 따라 칠하기"에서 지금 몇 번을 칠하는지. 한 번호를 다 칠하면 다음 번호로 넘어간다.
(function() {
  const { ColorGuide } = window;
  // 한 번호를 다 칠한 뒤 다음 번호로 넘어가기까지. 마지막 칸이 번지는 모습을 보고 넘어간다.
  const NEXT_NUMBER_DELAY = 520;

  // 도안에 정해 둔 색을 읽는다. undefined 는 읽는 중, null 은 없음
  function useColorGuide(art, isWanted) {
    const canGuide = isWanted && ColorGuide.canGuide(art);
    const [guide, setGuide] = React.useState(canGuide ? undefined : null);
    React.useEffect(() => {
      if (!canGuide) return undefined;
      let cancelled = false;
      ColorGuide.load(art).catch(() => null).then((loaded) => { if (!cancelled) setGuide(loaded); });
      return () => { cancelled = true; };
    }, [art, canGuide]);
    return guide;
  }

  // isWanted   번호를 쓸 수 있는 화면인지
  // guided     사용자가 번호 따라 칠하기를 골랐는지
  // remaining  아직 칠하지 않은 칸들
  function useNumbers({ art, isWanted, guided, remaining }) {
    const guide = useColorGuide(art, isWanted);
    const isGuided = Boolean(guide) && guided === true;
    const [number, setNumber] = React.useState(1);
    // 칠하다 만 그림의 첫 번호를 찾아 놓았는지
    const [isPlaced, setIsPlaced] = React.useState(false);
    const hasFilledRef = React.useRef(false);
    // left[번호] 는 남은 칸 수
    const left = React.useMemo(() => {
      if (!guide) return [];
      const counts = Array(guide.colors.length + 1).fill(0);
      remaining.forEach((cell) => { counts[guide.numberOf[cell.label]] += 1; });
      return counts;
    }, [guide, remaining]);
    // totals[번호] 는 그 번호가 붙은 칸 수
    const totals = React.useMemo(() => {
      if (!guide) return [];
      const counts = Array(guide.colors.length + 1).fill(0);
      Object.values(guide.numberOf).forEach((own) => { counts[own] += 1; });
      return counts;
    }, [guide]);
    const findNext = (from) => [...left.keys()].slice(1).sort((a, b) => (a <= from) - (b <= from) || a - b).find((other) => left[other] > 0);

    // 칠하다 만 그림을 열면 아직 남은 첫 번호부터 시작한다.
    React.useEffect(() => {
      if (!isGuided || isPlaced || !left.some(Boolean)) return;
      setIsPlaced(true);
      setNumber(findNext(0));
    }, [isGuided, left]);

    // 칠해서 끝난 번호만 넘긴다. 다 칠한 번호를 일부러 골랐을 때는 그대로 둔다.
    React.useEffect(() => {
      if (!isGuided || !hasFilledRef.current || left[number] !== 0) return undefined;
      const next = findNext(number);
      if (!next) return undefined;
      const timer = window.setTimeout(() => pick(next), NEXT_NUMBER_DELAY);
      return () => window.clearTimeout(timer);
    }, [isGuided, left, number]);

    const pick = (next) => {
      hasFilledRef.current = false;
      setNumber(next);
    };
    return {
      guide,
      // 색 정보를 읽는 잠깐 동안
      isWaiting: guide === undefined && guided === true,
      isGuided,
      isPlaced,
      number,
      left,
      totals,
      pick,
      noteFill: () => { hasFilledRef.current = true; },
      numberAt: (label) => isGuided ? guide.numberOf[label] : 0,
      allowsOnly: (wanted) => isGuided ? (label) => guide.numberOf[label] === wanted : undefined
    };
  }

  window.Numbers = { useNumbers };
})();
