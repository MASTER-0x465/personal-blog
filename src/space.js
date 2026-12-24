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
function tool(i) {
  const [name, , run] = tools[i];
  popup(
    "<h2>" +
      name +
      '</h2><textarea rows="5" placeholder="' +
      (i === 1
        ? "秒、毫秒或日期，留空获取当前时间"
        : i === 7
          ? "无需输入"
          : "输入内容，仅在本机处理") +
      '"></textarea><div class="row"><button class="primary" id="run">转换</button><button id="copy">复制结果</button></div><div id="result"></div>',
  );
  $("#run").onclick = async () => {
    const out = $("#result");
    try {
      const v = await run($("#popup textarea").value);
      out.innerHTML =
        i === 2 ? '<img src="' + v + '"/>' : "<pre>" + esc(v) + "</pre>";
    } catch {
      out.textContent = "输入无效或内容过长";
    }
  };
  $("#copy").onclick = async (e) => {
    await navigator.clipboard.writeText(
      $("#result img")?.src || $("#result").textContent,
    );
    e.target.textContent = "已复制";
  };
  if (i === 7 || i === 1) $("#run").click();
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
  $("#login").onclick = async () => {
    if (key) {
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
function render() {
  dialog.close();
  $("#popup").replaceChildren();
  const [route, id] = (location.hash.slice(1) || "home").split("/");
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + route));
  $("#home").hidden = route !== "home";
  page.hidden = route === "home";
  page.replaceChildren();
  const x = [...cloud, ...local].find((v) => v.id === id);
  if (route === "home") $("#recent").innerHTML = rows(publicRows().slice(0, 3));
  else if (route === "garden" || route === "desk") listing(route === "desk");
  else if (route === "tools")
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
