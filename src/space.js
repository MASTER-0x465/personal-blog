import {
  createIcons,
  Search,
  NotebookText,
  Blocks,
  ArrowUpRight,
  SquarePen,
  FileText,
  Braces,
  Clock,
  QrCode,
  Link,
  Terminal,
  ChevronRight,
  Code,
  Hash,
} from "lucide";
import { marked } from "marked";
import DOMPurify from "dompurify";
import QRCode from "qrcode";
import { paint } from "./landscape";
const $ = (s) => document.querySelector(s);
const icons = () =>
  createIcons({
    icons: {
      Search,
      NotebookText,
      Blocks,
      ArrowUpRight,
      SquarePen,
      FileText,
      Braces,
      Clock,
      QrCode,
      Link,
      Terminal,
      ChevronRight,
      Code,
      Hash,
    },
  });
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const md = (s) =>
  DOMPurify.sanitize(marked.parse(s), {
    ALLOWED_TAGS:
      "p h1 h2 h3 h4 h5 h6 ul ol li a pre code blockquote em strong del hr br table tbody thead tr th td".split(
        " ",
      ),
    ALLOWED_ATTR: ["href", "title"],
  });
const archive = JSON.parse($("main").dataset.archive),
  page = $("#page"),
  dialog = $("dialog");
const popup = (html) => {
  $("#popup").innerHTML = html;
  dialog.showModal();
  icons();
  $("#popup input")?.focus();
};
$("#close").onclick = () => dialog.close();
const button = (v, i) =>
  '<button data-tool="' +
  i +
  '"><i data-lucide="' +
  v[1] +
  '"></i>' +
  v[0] +
  "</button>";
const tools = [
  ["JSON", "braces", (s) => JSON.stringify(JSON.parse(s), null, 2)],
  [
    "时间戳",
    "clock",
    (s) => {
      const d = !s
        ? new Date()
        : /^\d+$/.test(s)
          ? new Date(+s * (s.length <= 10 ? 1000 : 1))
          : new Date(s);
      return d.toISOString() + "\n" + d.toLocaleString() + "\n" + d.getTime();
    },
  ],
  ["二维码", "qr-code", (s) => QRCode.toDataURL(s, { width: 300 })],
  ["URL 编码", "link", encodeURIComponent],
  ["URL 解码", "link", decodeURIComponent],
  [
    "Base64",
    "code",
    (s) =>
      btoa(
        Array.from(new TextEncoder().encode(s), (n) =>
          String.fromCharCode(n),
        ).join(""),
      ),
  ],
  [
    "Base64 解码",
    "code",
    (s) =>
      new TextDecoder().decode(
        Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
      ),
  ],
  ["UUID", "hash", () => crypto.randomUUID()],
];
$("#quick").innerHTML = tools.slice(0, 4).map(button).join("");
const guides = {
  JSON: {
    help: "把挤在一行的 JSON 排成带缩进的多行，方便查看接口返回的数据。粘贴完整内容，字段名和字符串要用双引号。",
    example: '{"name":"MASTER","tools":["JSON","UUID"]}',
    action: "格式化",
  },
  时间戳: {
    help: "查看日志里的数字对应哪一刻。输入 10 位秒数、13 位毫秒数或日期时间，留空可查看现在。结果依次为 UTC 时间、本地时间和毫秒数。",
    example: "1704067200",
    action: "转换时间",
  },
  二维码: {
    help: "把网址或文字变成手机能扫的二维码。输入完整网址（含 https://），生成后用手机相机扫码即可打开。复制按钮会复制图片的数据链接。",
    example: "https://www.masterwn.com/",
    action: "生成二维码",
  },
  "URL 编码": {
    help: "把搜索词等单个参数值放进网址时，用它处理空格、中文和 & 等符号。只粘贴参数值，完整网址里的斜杠也会被编码。",
    example: "咖啡 & 茶",
    action: "编码",
  },
  "URL 解码": {
    help: "把网址中带百分号的片段还原成文字。粘贴参数值即可，例如 %20 表示空格。加号会原样保留。",
    example: "%E5%92%96%E5%95%A1%20%26%20%E8%8C%B6",
    action: "解码",
  },
  Base64: {
    help: "把普通文字按 UTF-8 转成 Base64 字符串，适合需要这种格式的接口。任何人都能解码，请勿用它保护密码。",
    example: "你好",
    action: "编码",
  },
  "Base64 解码": {
    help: "把 Base64 字符串还原为 UTF-8 文字。粘贴编码后的内容即可。图片、压缩包等二进制数据可能显示为乱码。",
    example: "5L2g5aW9",
    action: "解码",
  },
  UUID: {
    help: "为测试数据、文件或请求生成一个随机标识符（UUID v4）。打开时已生成一个，点击“重新生成”可换一个，再复制到需要的位置。",
    action: "重新生成",
  },
};
function tool(i) {
  const [name, , run] = tools[i];
  const { help, example, action } = guides[name];
  const copyLabel = name === "二维码" ? "复制图片数据链接" : "复制结果";
  popup(`<h2>${name}</h2>
    <div class="tool-guide" id="guide">
      <div>${esc(help)}</div>
      ${example ? `<div class="example"><code>${esc(example)}</code><button id="try">试用示例</button></div>` : ""}
    </div>
    ${example ? `<textarea rows="4" aria-label="${name}输入" aria-describedby="guide" placeholder="${name === "时间戳" ? "留空获取当前时间" : "输入内容，仅在本机处理"}"></textarea>` : ""}
    <div class="row"><button class="primary" id="run">${action}</button><button id="copy" disabled>${copyLabel}</button></div>
    <div id="result" aria-live="polite"></div>`);
  const input = $("#popup textarea"),
    copy = $("#copy"),
    out = $("#result"),
    start = $("#run");
  function reset() {
    copy.disabled = true;
    copy.textContent = copyLabel;
    out.replaceChildren();
  }
  if (input) {
    input.oninput = reset;
    $("#try").onclick = () => {
      if (
        input.value &&
        input.value !== example &&
        !confirm("用示例替换当前输入？")
      )
        return;
      input.value = example;
      start.click();
    };
  }
  start.onclick = async () => {
    reset();
    const source = input?.value ?? "";
    try {
      const v = await run(source);
      if (input && input.value !== source) return;
      out.innerHTML =
        name === "二维码"
          ? '<img alt="生成的二维码" src="' + v + '"/>'
          : "<pre>" + esc(v) + "</pre>";
      copy.disabled = false;
    } catch {
      out.textContent = "输入无效或内容过长，请对照示例检查。";
    }
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        out.querySelector("img")?.src || out.textContent,
      );
      copy.textContent = "已复制";
    } catch {
      copy.textContent = "复制失败，请检查剪贴板权限";
    }
  };
  if (!input || name === "时间戳") start.click();
}
let night = false;
paint($("canvas"));
$("#terminal").onclick = () => {
  popup(
    '<h2>master@space:~$</h2><pre id="output">help · whoami · night · open · exit</pre><input placeholder="输入命令，按 Enter 执行">',
  );
  $("#popup input").onkeydown = (e) => {
    if (e.key !== "Enter") return;
    const cmd = e.target.value.trim();
    if (cmd === "night") {
      paint($("canvas"), (night = !night));
      dialog.close();
    }
    if (cmd === "open") {
      location.hash = "tools";
      dialog.close();
    }
    if (cmd === "exit") dialog.close();
    $("#output").textContent =
      {
        whoami: "MASTER / Backend Developer",
        help: "night 切换夜景 · open 打开工具箱 · exit 退出",
        sudo: "Nice try 😎",
        42: "The answer to life, the universe and everything.",
      }[cmd] || "command not found";
    e.target.value = "";
  };
};
const tick = () =>
  ($("time").textContent = new Date().toLocaleTimeString("zh-CN", {
    hour12: false,
  }));
tick();
setInterval(tick, 1000);
let key = "",
  cloud = [],
  local = JSON.parse(localStorage.space || "[]"),
  status = "正在检查云端";
async function api(data, method = data ? "POST" : "GET", suffix = "") {
  const r = await fetch("/api/space" + suffix, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: "Bearer " + key } : {}),
    },
    body: JSON.stringify(data),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("云端未连接");
  const value = await r.json();
  if (!r.ok) throw Error(value.error || "云端请求失败");
  return value;
}
async function sync() {
  try {
    cloud = await api();
    status = key ? "已登录云端" : "云端可用，登录后可发布";
  } catch (e) {
    status = e.message;
    iconRequest = undefined;
    key = "";
    cloud = [];
  }
}
const all = () => [...cloud, ...archive].sort((a, b) => b.updated - a.updated);
const publicRows = () => all().filter((x) => x.legacy || x.published);
const rows = (xs) =>
  xs
    .map(
      (x) =>
        '<a class="entry" href="' +
        (x.legacy ? "/blog/" + encodeURIComponent(x.id) : "#read/" + x.id) +
        '"><i data-lucide="file-text"></i><div><strong>' +
        esc(x.title) +
        "</strong><small>" +
        x.kind +
        " · " +
        new Date(x.updated).toISOString().slice(0, 10) +
        " " +
        esc(x.tags) +
        " " +
        (x.local ? "本机" : x.legacy || x.published ? "" : "私密") +
        '</small></div><i data-lucide="chevron-right"></i></a>',
    )
    .join("") || "<p>暂无记录</p>";
function listing(desk) {
  const list = desk ? [...local, ...cloud] : publicRows();
  page.innerHTML =
    "<article><h2>" +
    (desk ? "私人工作台" : "数字花园") +
    '<a href="#new">＋ 新建</a></h2>' +
    (desk
      ? '<p class="hint">' +
        esc(status) +
        ' · 本机记录仅保存在当前浏览器，清除数据会丢失。登录后新建内容默认私密。</p><button id="login">' +
        (key ? "退出登录" : "连接云端") +
        '</button> <button id="export">导出记录</button>'
      : "") +
    '<input id="filter" placeholder="搜索标题、标签或内容"><div class="row">' +
    ["全部", "文章", "笔记", "动态", ...(desk ? ["书签", "剪贴板"] : [])]
      .map((v) => '<button class="kind">' + v + "</button>")
      .join("") +
    '</div><div id="list"></div></article>';
  let kind = "全部";
  function update() {
    document
      .querySelectorAll(".kind")
      .forEach((b) => b.classList.toggle("chosen", b.textContent === kind));
    $("#list").innerHTML = rows(
      list.filter(
        (x) =>
          (kind === "全部" || kind === x.kind) &&
          [x.title, x.tags, x.body]
            .join(" ")
            .toLowerCase()
            .includes($("#filter").value.toLowerCase()),
      ),
    );
    icons();
  }
  $("#filter").oninput = update;
  document.querySelectorAll(".kind").forEach(
    (b) =>
      (b.onclick = () => {
        kind = b.textContent;
        update();
      }),
  );
  update();
  if (!desk) return;
  $("#export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(list, null, 2)]));
    a.download = "space.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $("#login").onclick = toggleLogin;
}
async function toggleLogin() {
  if (key) {
    iconRequest = undefined;
    key = "";
    cloud = [];
    render();
    await sync();
    render();
    return;
  }
  popup(
    '<h2>工作台密钥</h2><form><input type="password" required autocomplete="current-password"><button>登录</button></form>',
  );
  $("#popup form").onsubmit = async (e) => {
    e.preventDefault();
    key = $("#popup input").value;
    dialog.close();
    $("#popup").replaceChildren();
    await sync();
    render();
  };
}

function edit(x = {}) {
  const online = !!key && !x.local;
  page.innerHTML =
    "<article><h2>" +
    (x.id ? "编辑" : "新建") +
    " · " +
    (online ? "云端" : "本机") +
    '<a href="#desk">返回工作台</a></h2><form id="editor"><select>' +
    ["笔记", "文章", "动态", "书签", "剪贴板"]
      .map(
        (k) =>
          "<option " + (x.kind === k ? "selected" : "") + ">" + k + "</option>",
      )
      .join("") +
    '</select><input id="title" maxlength="160" required placeholder="标题"><input id="tags" maxlength="200" placeholder="标签，用空格分隔"><textarea rows="11" maxlength="100000" required placeholder="支持 Markdown，书签请填写完整网址"></textarea><div class="row"><button class="primary">保存</button><button type="button" id="preview">预览</button>' +
    (online
      ? '<label><input type="checkbox" id="publish" ' +
        (x.published ? "checked" : "") +
        "> 公开发布</label>"
      : "仅保存在此浏览器") +
    '</div><p id="error"></p></form></article>';
  $("#title").value = x.title || "";
  $("#tags").value = x.tags || "";
  $("textarea").value = x.body || "";
  const select = $("select");
  select.onchange = () => {
    if (online) {
      const p = $("#publish");
      p.disabled = select.selectedIndex > 2;
      if (p.disabled) p.checked = false;
    }
  };
  select.onchange();
  $("#preview").onclick = () =>
    popup('<div class="md">' + md($("textarea").value) + "</div>");
  $("#editor").onsubmit = async (e) => {
    e.preventDefault();
    const v = {
      id: x.id || crypto.randomUUID(),
      updated: x.updated,
      title: $("#title").value,
      tags: $("#tags").value,
      body: $("textarea").value,
      kind: select.value,
      favorite: select.value === "书签" && !!x.favorite,
      published: !!$("#publish")?.checked,
    };
    if (v.published && !confirm("确认向所有访客公开这条内容？")) return;
    const submit = e.target.querySelector("button");
    submit.disabled = true;
    try {
      if (online) {
        await api(v);
        cloud = await api();
      } else
        saveLocal([
          { ...v, local: true, updated: Date.now() },
          ...local.filter((a) => a.id !== v.id),
        ]);
      location.hash = "desk";
    } catch (e) {
      $("#error").textContent = e.message;
      submit.disabled = false;
    }
  };
}
function saveLocal(list) {
  localStorage.space = JSON.stringify(list);
  local = list;
}
function read(x) {
  const can = x.local || key;
  page.innerHTML =
    "<article><h2>" +
    esc(x.title) +
    "</h2><small>" +
    esc(x.tags) +
    '</small><div class="md">' +
    (["书签", "剪贴板"].includes(x.kind)
      ? "<pre>" + esc(x.body) + "</pre>"
      : md(x.body)) +
    '</div><div class="row"><button id="copyBody">复制原文</button>' +
    (x.kind === "书签" && /^https?:\/\//i.test(x.body)
      ? '<a href="' + esc(x.body) + '" rel="noreferrer">打开网址 ↗</a>'
      : "") +
    (can
      ? '<a href="#edit/' +
        x.id +
        '">编辑</a><button id="delete">删除</button>' +
        (x.local && key ? '<button id="upload">另存到云端</button>' : "")
      : "") +
    '</div><p id="error"></p></article>';
  $("#copyBody").onclick = async (e) => {
    await navigator.clipboard.writeText(x.body);
    e.target.textContent = "已复制";
  };
  if (key && x.kind === "剪贴板") {
    const share = document.createElement("button");
    share.textContent = "生成 10 分钟分享链接";
    $("#copyBody").after(share);
    share.onclick = async () => {
      if (
        !confirm(
          "持有链接的人可在 10 分钟内读取这份文本副本。删除原文不会撤回链接，确认分享？",
        )
      )
        return;
      try {
        const { token } = await api({ body: x.body }, "POST", "?share");
        const url = location.origin + "/api/space?t=" + token;
        popup('<h2>10 分钟内有效</h2><input readonly><img alt="分享二维码">');
        $("#popup input").value = url;
        $("#popup input").select();
        $("#popup img").src = await QRCode.toDataURL(url);
      } catch (e) {
        $("#error").textContent = e.message;
      }
    };
  }
  if ($("#upload"))
    $("#upload").onclick = () =>
      edit({ ...x, id: undefined, updated: undefined, local: false });
  if (can)
    $("#delete").onclick = async () => {
      if (!confirm("确定永久删除？")) return;
      try {
        if (x.local) saveLocal(local.filter((a) => a.id !== x.id));
        else {
          await api(x, "DELETE");
          cloud = await api();
        }
        location.hash = "desk";
      } catch (e) {
        $("#error").textContent = e.message;
      }
    };
}
function siteAddress(value) {
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url
      : null;
  } catch {
    return null;
  }
}

let iconRequest;
function showSiteIcons(container) {
  const cards = container.querySelectorAll(".siteCard a[target] > b");
  iconRequest ??= api(undefined, "GET", "?icons").catch(() => ({}));
  iconRequest.then((cache) => {
    for (const badge of cards) {
      if (!badge.isConnected) continue;
      const url = new URL(badge.parentElement.href);
      const png = cache[url.origin];
      const host = url.hostname;
      if (
        !png &&
        (url.protocol !== "https:" ||
          !host.includes(".") ||
          /(^[0-9.]+$|\.(local|internal|localhost|lan|home|test)$)/i.test(host))
      )
        continue;
      const image = new Image(24, 24);
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.onload = () => badge.classList.add("loaded");
      image.onerror = () => image.remove();
      badge.append(image);
      image.src = png
        ? "data:image/png;base64," + png
        : url.origin + "/favicon.ico";
    }
  });
}

function navigation(category = "全部", query = "") {
  const sites = [...cloud, ...local].filter((x) => x.kind === "书签");
  const group = (x) => x.tags.trim() || "未分类";
  const groups = [...new Set(sites.map(group))].sort((a, b) =>
    a.localeCompare(b, "zh-CN"),
  );
  if (!groups.includes(category)) category = "全部";
  page.innerHTML = `<article class="navigator"><h2>私人导航 <a href="#desk">工作台 ↗</a></h2>
  <div class="row"><input type="search" id="findSite" placeholder="搜索名称、域名或分类" aria-label="搜索网站"><button class="primary" id="addSite">＋ 添加网站</button></div>
  <div class="row" id="categories"></div><span id="starStatus" role="status"></span><div id="sites"></div></article>`;
  const input = $("#findSite");
  input.value = query;
  function draw() {
    const q = input.value.trim().toLowerCase();
    const matches = sites.filter((x) =>
      [x.title, x.body, group(x)].join(" ").toLowerCase().includes(q),
    );
    const grouped = groups.map((g) => [
      g,
      matches.filter((x) => group(x) === g),
    ]);
    $("#categories").innerHTML = [["全部", matches], ...grouped]
      .map(
        ([g, xs], i) =>
          `<button class="${category === g ? "chosen" : ""}" data-group="${i}">${esc(g)} · ${xs.length}</button>`,
      )
      .join("");
    const favorites = matches.filter((x) => x.favorite);
    const sections =
      category === "全部"
        ? [["★ 我的收藏", favorites], ...grouped]
        : grouped
            .filter(([g]) => g === category)
            .map(([g, xs]) => [
              g,
              xs.sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)),
            ]);
    $("#sites").innerHTML =
      sections
        .filter(([, xs]) => xs.length)
        .map(
          ([g, xs]) =>
            `<h3>${esc(g)}</h3><div class="siteGrid">${xs
              .map((x) => {
                const u = siteAddress(x.body);
                return `<div class="siteCard"><a ${u ? 'href="' + esc(u.href) + '" target="_blank" rel="noopener noreferrer"' : 'href="#read/' + esc(x.id) + '"'} title="${esc(x.title)}"><b>${esc(Array.from(x.title)[0])}</b><div><strong>${esc(x.title)}</strong><small>${x.local ? "本机 · " : ""}${esc(u?.host || "请编辑网址")}</small></div></a><button class="star" data-id="${esc(x.id)}" aria-pressed="${!!x.favorite}" aria-label="收藏 ${esc(x.title)}" title="${x.favorite ? "取消收藏" : "收藏到顶部"}">${x.favorite ? "★" : "☆"}</button><a class="manage" aria-label="管理 ${esc(x.title)}" href="#read/${esc(x.id)}">•••</a></div>`;
              })
              .join("")}</div>`,
        )
        .join("") || "<p>没有匹配的网站。可以添加网站或切换分类。</p>";
    showSiteIcons($("#sites"));
  }
  const panel = $("#sites");
  const pending = new Set();
  panel.onclick = async (e) => {
    const button = e.target.closest(".star");
    if (!button) return;
    const x = sites.find((s) => s.id === button.dataset.id);
    if (!x || pending.has(x.id)) return;
    pending.add(x.id);
    button.disabled = true;
    const status = $("#starStatus");
    const next = { ...x, favorite: !x.favorite };
    try {
      if (x.local) {
        saveLocal(local.map((item) => (item.id === x.id ? next : item)));
      } else {
        const result = await api(next);
        if (!result.updated) throw Error("请刷新页面后重试");
        next.updated = result.updated;
      }
      Object.assign(x, next);
      if (!panel.isConnected) return;
      const anchor = button.closest(".siteCard");
      const top = anchor.getBoundingClientRect().top;
      const last =
        button ===
        Array.from(panel.querySelectorAll(".star"))
          .filter((b) => b.dataset.id === x.id)
          .at(-1);
      draw();
      const replacement = Array.from(panel.querySelectorAll(".star"))
        .filter((b) => b.dataset.id === x.id)
        .at(-1);
      if (last && category === "全部" && replacement) {
        window.scrollBy(
          0,
          replacement.closest(".siteCard").getBoundingClientRect().top - top,
        );
      }
      status.textContent = next.favorite
        ? "已收藏，可在全部分类顶部查看"
        : "已取消收藏，网站仍保留在原分类";
    } catch (err) {
      status.textContent = err.message;
    } finally {
      pending.delete(x.id);
      button.disabled = false;
    }
  };
  $("#categories").onclick = (e) => {
    if (e.target.dataset.group === undefined) return;
    category = ["全部", ...groups][e.target.dataset.group];
    draw();
  };
  input.oninput = draw;
  draw();
  $("#addSite").onclick = () => {
    popup(`<h2>添加私人网站</h2><form id="siteForm">
    <label>网址<input name="address" required placeholder="example.com" inputmode="url"></label>
    <label>名称<input name="title" maxlength="160" placeholder="留空使用域名"></label>
    <label>选择或新建分类<input name="category" list="options" maxlength="200" value="${category === "全部" ? "" : esc(category)}" placeholder="未分类"></label>
    <datalist id="options">${groups.map((g) => '<option value="' + esc(g) + '"></option>').join("")}</datalist>
    <p class="hint">仅自己可见。请避免保存包含密码或登录令牌的链接。</p><p id="error" role="alert"></p><button class="primary">保存到云端</button></form>`);
    $("#siteForm").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target,
        data = new FormData(form);
      const raw = data.get("address").trim();
      const u = siteAddress(
        /^[a-z][\w+.-]*:/i.test(raw) && !/^([\w.-]+):\d+/.test(raw)
          ? raw
          : "https://" + raw,
      );
      const tags = data.get("category").trim() || "未分类";
      const err = $("#error");
      if (!u) return (err.textContent = "请填写有效的 HTTP 或 HTTPS 网址。");
      if (tags === "全部") return (err.textContent = "请使用其他分类名称。");
      if (sites.some((s) => siteAddress(s.body)?.href === u.href))
        return (err.textContent = "该网址已在导航中。");
      const btn = form.querySelector("button");
      btn.disabled = true;
      try {
        await api({
          id: crypto.randomUUID(),
          title: data.get("title").trim() || u.host,
          body: u.href,
          kind: "书签",
          tags,
          published: false,
        });
        const fresh = await api();
        if (!key) return;
        cloud = fresh;
        if (form.isConnected && location.hash === "#links") {
          dialog.close();
          navigation(tags);
        }
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
      }
    };
  };
}
function render() {
  dialog.close();
  $("#popup").replaceChildren();
  const [route, id] = (location.hash.slice(1) || "home").split("/");
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + route));
  document.body.classList.toggle("wide-nav", route === "links" && !!key);
  $("#home").hidden = route !== "home";
  page.hidden = route === "home";
  page.replaceChildren();
  const x = [...cloud, ...local].find((v) => v.id === id);
  if (route === "home") $("#recent").innerHTML = rows(publicRows().slice(0, 3));
  else if (route === "garden" || route === "desk") listing(route === "desk");
  else if (route === "links") {
    if (key) navigation();
    else {
      page.innerHTML =
        '<article><h2>私人导航</h2><p>登录工作台后，按分类浏览、搜索或添加网站。</p><p class="hint" id="state"></p><button class="primary" id="login">登录并打开导航</button></article>';
      $("#state").textContent = status;
      $("#login").onclick = toggleLogin;
    }
  } else if (route === "tools")
    page.innerHTML =
      '<h2>工具箱</h2><div class="tools">' +
      tools.map(button).join("") +
      "</div>";
  else if (route === "new") edit();
  else if (route === "edit" && x && (key || x.local)) edit(x);
  else if (route === "read" && x) read(x);
  else page.textContent = "未找到内容，私密记录请先登录工作台。";
  icons();
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tool]");
  if (b) {
    dialog.close();
    tool(+b.dataset.tool);
  }
  if (e.target.closest("dialog a")) dialog.close();
});
$("#search").onclick = () => {
  popup(
    '<h2>快速查找</h2><input placeholder="搜索工具或记录"><div id="hits"></div>',
  );
  const input = $("#popup input");
  input.oninput = () => {
    const q = input.value.toLowerCase();
    $("#hits").innerHTML =
      tools
        .map((t, i) => (t[0].toLowerCase().includes(q) ? button(t, i) : ""))
        .join("") +
      rows(
        [...local, ...all()].filter((x) =>
          (x.title + x.tags).toLowerCase().includes(q),
        ),
      );
    icons();
  };
  input.oninput();
};
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    $("#search").click();
  }
});
icons();
sync().then(() => {
  render();
  window.onhashchange = render;
});
