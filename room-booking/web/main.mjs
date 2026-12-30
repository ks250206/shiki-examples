import * as ui from "./ui.mjs";
import * as api from "./client.js";
import { start } from "./app.mjs";
import { mount } from "./iroha.mjs";

const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

// The file goes straight to the object storage. The server only signs the URL
// and checks the result.
async function upload(_, { key: room, root }) {
  const input = root.querySelector("#photo-" + room);
  const file = input.files[0];
  input.value = "";
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("JPEG、PNG、WebP の画像を選んでください。");
  if (file.size > 5 * 1024 * 1024) throw new Error("写真は 5 MB 以下にしてください。");
  const begun = await api.startPhoto(location.origin, { room }, { content_type: file.type });
  if (!begun.ok) throw new Error(begun.error.message);
  const sent = await fetch(begun.data.url, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
    .catch(() => ({ ok: false }));
  if (!sent.ok) throw new Error("写真を送信できません。");
  const saved = await api.savePhoto(location.origin, { room }, { key: begun.data.key });
  if (!saved.ok) throw new Error(saved.error.message);
}

start(document.querySelector("#app"), { ...ui, initial: () => ui.initial(today) }, {
  mount,
  ports: {
    upload,
    visible: () => !document.hidden,
    focus: (id, { root }) => root.querySelector("#" + id).focus(),
  },
});
