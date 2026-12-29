import { signal, derived } from "./state.mjs";
import { mount } from "./iroha.mjs";
import { view } from "./view.mjs";
import * as api from "./client.js";

const base = location.origin;
const size = 6;
const date = new Date();
const jst = { timeZone: "Asia/Tokyo" };
const today = date.toLocaleDateString("sv-SE", jst);
const blank = { id: "", title: "", room: "Sora", day: today, hour: "10", owner: "", status: "" };
const filters = { query: "", filter: "", room_filter: "", page: 1, mine: false };
const store = signal({
  ...blank, ...filters, all: [], user: "", busy: true, modal: "", message: "", error: "",
  today: date.toLocaleDateString("ja-JP", { ...jst, dateStyle: "full" }),
});
const update = patch => store.set({ ...store.get(), ...patch });
const clock = n => String(n).padStart(2, "0") + ":00";
const shortDate = new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", weekday: "short", ...jst });

function project(m) {
  const matches = m.all.filter(row =>
    (!m.mine || row.owner === m.user) &&
    (!m.filter || row.status === m.filter) &&
    (!m.room_filter || row.room === m.room_filter) &&
    row.title.toLowerCase().includes(m.query.trim().toLowerCase()));
  const total = Math.max(1, Math.ceil(matches.length / size));
  const page = Math.min(m.page, total);
  const start = (page - 1) * size;
  const rows = matches.slice(start, start + size).map(row => ({
    ...row, id: String(row.id), date: shortDate.format(new Date(row.day + "T00:00:00+09:00")),
    time: clock(row.hour) + " – " + clock(row.hour + 1),
  }));
  const summary = matches.length ? "全 " + matches.length + " 件中　" + (start + 1) + "–" + (start + rows.length) + " 件" : "0 件";
  return view({ ...m, page, total, rows, summary });
}

async function refresh() {
  const [list, me] = await Promise.all([api.listBookings(base), fetch("/api/me")]);
  if (!list.ok) throw new Error(list.error.message);
  if (!me.ok && me.status !== 401) throw new Error("利用者を確認できません。");
  const user = me.ok ? await me.text() : "";
  update({ all: list.data, user, mine: user !== "" && store.get().mine });
}

let timer;
function notify(message) {
  clearTimeout(timer);
  update({ message });
  timer = setTimeout(() => update({ message: "" }), 3000);
}

async function submit(action, m) {
  const params = { id: m.id };
  const draft = { title: m.title, room: m.room, day: m.day, hour: Number(m.hour) };
  if (action === "save" && !draft.title.trim()) throw new Error("予約名を入力してください。");
  const [send, message] = {
    save: [() => m.modal === "new" ? api.createBooking(base, draft) : api.editBooking(base, params, draft), "予約を申請しました"],
    remove: [() => api.removeBooking(base, params), "予約を削除しました"],
    approve: [() => api.approve(base, params), "予約を承認しました"],
    reject: [() => api.reject(base, params), "予約を却下しました"],
  }[action];
  const result = await send();
  if (!result.ok) {
    if (result.status === 401) update({ user: "", modal: "account", mine: false });
    throw new Error(result.error.message);
  }
  update(action === "save" ? { modal: "", ...filters } : { modal: "" });
  await refresh();
  if (action === "save") {
    const i = store.get().all.findIndex(r => r.room === draft.room && r.hour === draft.hour &&
      r.day === draft.day && r.status === "pending");
    if (i >= 0) update({ page: 1 + Math.floor(i / size) });
  }
  notify(message);
}

let next = "";
async function dispatch(action, value, key) {
  const m = store.get();
  if (m.busy) return;
  const show = (modal, patch = {}) => update({ modal, error: "", message: "", ...patch });
  switch (action) {
    case "all": return update(filters);
    case "mine":
    case "new":
      if (!m.user) { next = action; return show("account"); }
      return action === "mine" ? update({ ...filters, mine: true }) : show("new", blank);
    case "login": next = ""; return show("account");
    case "open": {
      const row = m.all.find(r => String(r.id) === key);
      return show("detail", { ...row, hour: String(row.hour) });
    }
    case "edit": case "confirm": return show(action);
    case "close": return show("");
    case "search": return update({ query: value, page: 1 });
    case "filter": case "room_filter": return update({ [action]: value, page: 1 });
    case "title": case "room": case "day": case "hour": return update({ [action]: value, error: "" });
    case "prev": return update({ page: Math.max(1, m.page - 1) });
    case "next": return update({ page: m.page + 1 });
  }
  update({ busy: true, error: "" });
  try {
    if (["member", "admin", "logout"].includes(action)) {
      const path = action === "logout" ? "/api/logout" : "/api/login/" + action;
      const res = await fetch(path, { method: "POST" });
      if (!res.ok) throw new Error("アカウントを切り替えられません。");
      await refresh();
      if (action !== "logout" && store.get().user !== action) throw new Error("localhost から開き、Cookie を許可してください。");
      show("", filters);
      const resume = next;
      next = "";
      if (action !== "logout" && resume === "new") show("new", blank);
      if (action !== "logout" && resume === "mine") update({ mine: true });
    } else {
      await submit(action, m);
    }
  } catch (error) {
    update({ error: error.message });
  } finally {
    update({ busy: false });
  }
}

mount(document.querySelector("#app"), derived([store], project), dispatch);
refresh().catch(error => update({ error: error.message })).finally(() => update({ busy: false }));
