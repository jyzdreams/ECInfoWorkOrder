export const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export async function loadChapters() {
  const response = await fetch("./data/prd-v2.json", { cache: "no-cache" });
  if (!response.ok) throw Error(response.status);
  return response.json();
}
export function prdMarkdown(chapter) {
  const inline = (text) =>
    esc(text)
      .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)<>]+)\)/g,
        '<a href="$2">$1</a>',
      );
  const lines = chapter.markdown.split(/\r?\n/);
  function list(start) {
    const indent = lines[start].search(/\S/);
    const tag = /^\d/.test(lines[start].trim()) ? "ol" : "ul";
    const marker = tag === "ol" ? /^\d+\.\s+/ : /^[-*]\s+/;
    let html = "<" + tag + ">",
      next = start;
    while (
      lines[next]?.search(/\S/) === indent &&
      marker.test(lines[next].trim())
    ) {
      html += "<li>" + inline(lines[next++].trim().replace(marker, ""));
      if (
        lines[next]?.search(/\S/) > indent &&
        /^(?:[-*]|\d+\.)\s/.test(lines[next].trim())
      ) {
        const nested = list(next);
        html += nested.html;
        next = nested.next;
      }
      html += "</li>";
    }
    return { html: html + "</" + tag + ">", next };
  }
  const cells = (line, tag) =>
    line
      .slice(1, -1)
      .split(/(?<!\\)\|/)
      .map(
        (cell) =>
          `<${tag}>${inline(cell.trim().replace(/\\\|/g, "|"))}</${tag}>`,
      )
      .join("");
  const out = [];
  let section = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("# ") || line === "---") continue;
    const summary =
      line.match(/^<details>\s*<summary>(.*?)<\/summary>$/) ||
      line.match(/^<summary>(.*?)<\/summary>$/);
    if (summary) {
      if (line.startsWith("<details>")) out.push("<details>");
      out.push("<summary>" + inline(summary[1]) + "</summary>");
    } else if (line === "<details>" || line === "</details>") out.push(line);
    else if (line.startsWith("## ")) {
      const item = chapter.sections[section++];
      out.push(`<h3 id="${item.anchor}">${inline(item.title)}</h3>`);
    } else if (line.startsWith("### "))
      out.push("<h4>" + inline(line.slice(4)) + "</h4>");
    else if (line.startsWith("|") && /^\|\s*:?-+/.test(lines[i + 1])) {
      out.push(
        '<div class="table-wrap"><table><thead><tr>' +
          cells(line, "th") +
          "</tr></thead><tbody>",
      );
      i++;
      while (lines[i + 1]?.startsWith("|"))
        out.push("<tr>" + cells(lines[++i], "td") + "</tr>");
      out.push("</tbody></table></div>");
    } else if (line.startsWith(">"))
      out.push("<blockquote>" + inline(line.slice(1)) + "</blockquote>");
    else if (line.startsWith("```")) {
      const code = [];
      while (++i < lines.length && !lines[i].startsWith("```"))
        code.push(lines[i]);
      out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
    } else if (/^(?:[-*]|\d+\.)\s/.test(line)) {
      const result = list(i);
      out.push(result.html);
      i = result.next - 1;
    } else
      out.push(
        (line.startsWith("**业务路径**") ? '<p class="route">' : "<p>") +
          inline(line) +
          "</p>",
      );
  }
  return out
    .join("")
    .replace(
      /<td>(✓|○)<\/td>/g,
      (_, symbol) =>
        '<td class="' +
        (symbol === "✓" ? "yes" : "later") +
        '">' +
        symbol +
        "</td>",
    );
}
