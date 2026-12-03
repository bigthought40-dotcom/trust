// 같은 두께의 단색 SVG를 사용해 기기별 이모지 모양 차이를 없앤다.
const paths = {
  shield: "M9 3h6v2h5v9h-2v3h-3v3H9v-3H6v-3H4V5h5V3Z",
  check: "m7 11 4 4 6-7",
  search: "M6 3h8v2h3v3h2v6h-2v3h-3v2H8v-2H5v-3H3V8h2V5h1V3Z M16 17l5 5",
  book: "M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3V4Z M12 6v15 M6 8h3 M15 8h3 M6 12h3 M15 12h3",
  users:
    "M6 3h5v2h2v5h-2v2H6v-2H4V5h2V3Z M2 21v-5h2v-2h10v2h2v5 M17 5h3v2h2v5h-2v2h-3 M19 17h3v4",
  lock: "M5 10h14v11H5V10Z M8 10V5h2V3h4v2h2v5 M12 14v3",
  clock: "M7 3h10v2h3v3h2v9h-3v3H5v-3H2V8h2V5h3V3Z M12 7v6h4",
  pause: "M7 5h3v14H7V5Z M14 5h3v14h-3V5Z",
  flag: "M5 22V3h14v10H5 M5 6h14 M12 3v10",
  chart: "M3 3v18h18 M7 17v-6h3v6 M13 17V6h3v11 M19 17v-8h2v8",
  info: "M6 3h12v2h3v14h-3v2H6v-2H3V5h3V3Z M12 7v1 M12 11v6",
  mail: "M3 5h18v14H3V5Z M3 6l9 7 9-7",
  menu: "M3 5h18 M3 12h18 M3 19h18",
  close: "m5 5 14 14 M5 19 19 5",
  globe:
    "M7 3h10v2h3v3h2v8h-2v3h-3v2H7v-2H4v-3H2V8h2V5h3V3Z M2 12h20 M9 3v18 M15 3v18",
  spark: "M10 3h4v5h2v2h5v4h-5v2h-2v5h-4v-5H8v-2H3v-4h5V8h2V3Z",
  file: "M5 2h10v3h4v17H5V2Z M15 2v5h4 M8 11h8 M8 15h8 M8 19h5",
};
export default function Icon({ name = "shield", size = 24, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name] || paths.shield} />
      {name === "shield" && <path d={paths.check} />}
    </svg>
  );
}
