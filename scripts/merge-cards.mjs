import fs from "node:fs";
import path from "node:path";

/**
 * 将左卡（GitHub Stats）与右卡（Top Languages）合并为一张完整 SVG 卡片，
 * 外层统一圆角边框，中间绘制一道竖向分割线。
 *
 * 用法：
 *   node scripts/merge-cards.mjs <leftSvg> <rightSvg> <outputSvg>
 */
function main() {
  const [leftPath, rightPath, outputPath] = process.argv.slice(2);

  if (!leftPath || !rightPath || !outputPath) {
    console.error(
      "错误：参数不足。\n用法：node scripts/merge-cards.mjs <leftSvg> <rightSvg> <outputSvg>"
    );
    process.exit(1);
  }

  for (const filePath of [leftPath, rightPath]) {
    if (!fs.existsSync(filePath)) {
      console.error(`错误：找不到输入 SVG 文件：${filePath}`);
      process.exit(1);
    }
  }

  const leftRaw = fs.readFileSync(leftPath, "utf8");
  const rightRaw = fs.readFileSync(rightPath, "utf8");

  const leftInfo = parseSvg(leftRaw, leftPath);
  const rightInfo = parseSvg(rightRaw, rightPath);

  const totalWidth = leftInfo.width + rightInfo.width;
  const totalHeight = Math.max(leftInfo.height, rightInfo.height);
  const dividerX = leftInfo.width;
  const dividerInset = 20;

  const leftInner = prepareInnerSvg(leftRaw, "left", 0, 0);
  const rightInner = prepareInnerSvg(rightRaw, "right", dividerX, 0);

  const mergedSvg = `<svg
  width="${totalWidth}"
  height="${totalHeight}"
  viewBox="0 0 ${totalWidth} ${totalHeight}"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
  role="img"
  aria-label="GitHub Stats and Most Used Languages"
>
  <rect
    data-testid="merged-card-bg"
    x="0.5"
    y="0.5"
    width="${totalWidth - 1}"
    height="${totalHeight - 1}"
    rx="4.5"
    fill="${leftInfo.bgFill}"
    stroke="${leftInfo.borderStroke}"
    stroke-opacity="1"
  />
  ${leftInner}
  <line
    x1="${dividerX}"
    y1="${dividerInset}"
    x2="${dividerX}"
    y2="${totalHeight - dividerInset}"
    stroke="${leftInfo.borderStroke}"
    stroke-width="1"
  />
  ${rightInner}
</svg>
`;

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, mergedSvg, "utf8");
  console.log(
    `已生成合并卡片：${outputPath} (${totalWidth}x${totalHeight}, bg=${leftInfo.bgFill}, stroke=${leftInfo.borderStroke})`
  );
}

function parseSvg(svgText, filePath) {
  const openTagMatch = svgText.match(/<svg\b[^>]*>/i);
  if (!openTagMatch) {
    console.error(`错误：文件不是有效的 SVG（缺少 <svg> 根标签）：${filePath}`);
    process.exit(1);
  }

  const openTag = openTagMatch[0];
  const widthMatch = openTag.match(/\bwidth="([\d.]+)"/i);
  const heightMatch = openTag.match(/\bheight="([\d.]+)"/i);
  if (!widthMatch || !heightMatch) {
    console.error(`错误：无法从 ${filePath} 解析 width/height 属性`);
    process.exit(1);
  }

  const bgRectMatch = svgText.match(
    /<rect\b[^>]*data-testid="card-bg"[^>]*\/?>/i
  );
  if (!bgRectMatch) {
    console.error(`错误：无法从 ${filePath} 找到 card-bg 背景节点`);
    process.exit(1);
  }

  const bgRect = bgRectMatch[0];
  const fillMatch = bgRect.match(/\bfill="([^"]+)"/i);
  const strokeMatch = bgRect.match(/\bstroke="([^"]+)"/i);
  if (!fillMatch || !strokeMatch) {
    console.error(`错误：无法从 ${filePath} 的 card-bg 解析 fill/stroke 颜色`);
    process.exit(1);
  }

  return {
    width: Number(widthMatch[1]),
    height: Number(heightMatch[1]),
    bgFill: fillMatch[1],
    borderStroke: strokeMatch[1],
  };
}

function prepareInnerSvg(svgText, prefix, x, y) {
  let cleaned = svgText.trim();

  // 移除单卡自身的背景与边框，改由最外层统一绘制
  cleaned = cleaned.replace(
    /<rect\b[^>]*data-testid="card-bg"[^>]*\/?>/i,
    ""
  );

  // 重命名常见 ID，避免两张内嵌 SVG 出现重复 ID
  cleaned = cleaned
    .replace(/\bid="titleId"/g, `id="${prefix}-titleId"`)
    .replace(/\bid="descId"/g, `id="${prefix}-descId"`)
    .replace(/\baria-labelledby="descId"/g, `aria-labelledby="${prefix}-descId"`);

  // 在内嵌 <svg> 根标签上设置定位坐标 x / y
  cleaned = cleaned.replace(
    /<svg\b/i,
    `<svg x="${x}" y="${y}"`
  );

  return cleaned;
}

main();
