export async function onRequest({ request, env }) {
  const reply = (data, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const db = env.DB;
  if (!db || !env.SPACE_KEY || env.SPACE_KEY.length < 32)
    return reply({ error: "尚未配置 DB 和 SPACE_KEY" }, 503);
  const key = request.headers.get("Authorization");
  const admin = key === "Bearer " + env.SPACE_KEY;
  if (!admin && (key || request.method !== "GET"))
    return reply({ error: "请检查工作台密钥" }, 401);
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY, data TEXT NOT NULL, published INTEGER, updated INTEGER)",
    )
    .run();
  const query = new URL(request.url).searchParams;
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS shares(token TEXT PRIMARY KEY, body TEXT, expires INTEGER)",
    )
    .run();
  if (query.has("icons")) {
    if (!admin || request.method !== "GET") return reply({}, 401);
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS site_icons(origin TEXT PRIMARY KEY, png TEXT NOT NULL)",
      )
      .run();
    const { results } = await db
      .prepare("SELECT origin, png FROM site_icons")
      .all();
    return reply(
      Object.fromEntries(results.map(({ origin, png }) => [origin, png])),
    );
  }
  if (query.has("t") && request.method === "GET") {
    const r = await db
      .prepare("SELECT body FROM shares WHERE token=? AND expires>?")
      .bind(query.get("t"), Date.now())
      .first();
    return new Response(r?.body || "分享不存在或已到期", {
      status: r ? 200 : 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  }
  if (admin && request.method === "POST" && query.has("share")) {
    const { body } = await request.json();
    if (typeof body !== "string" || !body || body.length > 100000)
      return reply({}, 400);
    const token = crypto.randomUUID().replaceAll("-", "").slice(0, 20);
    await db.batch([
      db.prepare("DELETE FROM shares WHERE expires<=?").bind(Date.now()),
      db
        .prepare("INSERT INTO shares VALUES(?,?,?)")
        .bind(token, body, Date.now() + 600000),
    ]);
    return reply({ token });
  }
  if (request.method === "GET") {
    const { results } = await db
      .prepare(
        "SELECT data, updated FROM entries " +
          (admin ? "" : "WHERE published=1 ") +
          "ORDER BY updated DESC",
      )
      .all();
    return reply(
      results.map((r) => ({ ...JSON.parse(r.data), updated: r.updated })),
    );
  }
  if (request.headers.get("Content-Type") !== "application/json")
    return reply({}, 415);
  const { id, title, body, tags, kind, published, updated, favorite } =
    await request.json();
  if (!/^[a-f0-9-]{36}$/.test(id)) return reply({}, 400);
  if (request.method === "DELETE") {
    const result = await db
      .prepare("DELETE FROM entries WHERE id=? AND updated=?")
      .bind(id, updated)
      .run();
    return result.meta.changes
      ? reply({})
      : reply({ error: "记录已变更，请刷新" }, 409);
  }
  if (
    request.method !== "POST" ||
    ![title, body, tags].every((v) => typeof v === "string") ||
    !["笔记", "文章", "动态", "书签", "剪贴板"].includes(kind) ||
    body.length > 100000 ||
    title.length > 160 ||
    tags.length > 200
  )
    return reply({ error: "请检查内容长度" }, 400);
  const visible = published === true && ["笔记", "文章", "动态"].includes(kind);
  const row = JSON.stringify({
    id,
    title,
    body,
    tags,
    kind,
    published: visible,
    ...(kind === "书签" && { favorite: favorite === true }),
  });
  const timestamp = Date.now();
  const result = updated
    ? await db
        .prepare(
          "UPDATE entries SET data=?,published=?,updated=? WHERE id=? AND updated=?",
        )
        .bind(row, +visible, timestamp, id, updated)
        .run()
    : await db
        .prepare("INSERT OR IGNORE INTO entries VALUES(?,?,?,?)")
        .bind(id, row, +visible, timestamp)
        .run();
  return result.meta.changes
    ? reply({ updated: timestamp })
    : reply({ error: "记录已变更，请先复制草稿再刷新" }, 409);
}
