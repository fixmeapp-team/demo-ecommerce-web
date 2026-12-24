import { encode } from "uqr";

type QrCodeProps = { codeContent: string; description: string };

/** Drawn here: the content is a secret, so no other site may make the picture. */
export function QrCode({ codeContent, description }: QrCodeProps) {
  const { data: codeRows, size: codeSize } = encode(codeContent, { border: 4 });
  const darkPath = codeRows
    .flatMap((codeRow, rowIndex) =>
      codeRow.map((isDark, columnIndex) => (isDark ? `M${columnIndex} ${rowIndex}h1v1h-1z` : "")),
    )
    .join("");
  return (
    <svg
      aria-label={description}
      className="w-56 max-w-full rounded-control bg-white"
      role="img"
      shapeRendering="crispEdges"
      viewBox={`0 0 ${codeSize} ${codeSize}`}
    >
      <path d={darkPath} fill="#000" />
    </svg>
  );
}
