// 生成は制作端末からのみ。指定がなければ企画を表示するだけ。
import { writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const shots = {
  "02-demo": [5, null], "03-demo": [5, null], "04-demo": [5, null], "01-demo": [10, null],
  "01-open": [0, "POV from inside a fridge. The door opens quickly. An adult cook scans the shelves, pauses between a cabbage and eggs, sighs. Cool fridge light meets warm kitchen light."],
  "01-cook": [25, "Close-up of an adult cook folding sticky hamburger mixture in a bowl. A smartphone stands beyond it facing away. One hand rises in a deliberate open palm gesture without touching the phone."],
  "01-table": [35, "A glossy glazed chicken dish lands on a small dining table. Two adults lean forward and smile at each other as steam rises."],
  "02-open": [0, "Start instantly on sticky dough stretching between an adult cook's fingers. The hand reaches toward a phone on a stand seen edge-on, stops just short and turns into an open palm. Hold the gap in profile."],
  "03-open": [0, "Over an adult's shoulder. Their thumb flicks through a rapid stream of out-of-focus food photos, then focus snaps to a conspicuously empty dinner plate."],
  "04-open": [0, "An adult couple at their kitchen counter. One holds up two vegetables, the other shrugs. Snap focus to the first cook's deadpan glance into camera."]
};
const [mode, id, out, ...files] = process.argv.slice(2);
const format = id?.startsWith("01-") ? "16:9" : "9:16";
const shot = Object.hasOwn(shots, id) && shots[id];
if (!shot) {
  console.table(shots);
  process.exit(id ? 1 : 0);
}
if (!shot[1] && mode !== "edit") throw Error("操作場面には実画面録画を指定してください");
const body = {
  model: "gemini-omni-1.2-flash",
  input: shot[1] + " Single continuous live-action shot, compact Japanese home kitchen, natural light, realistic anatomy. No readable screen, logos, lettering, music or speech. Room sounds only.",
  response_format: {type:"video", aspect_ratio:format, duration:"5s", resolution:"720p"}
};
if (mode === "plan") {
  console.log(body);
} else if (mode === "generate" && out && !existsSync(out)) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Error("GEMINI_API_KEY が未設定です");
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method:"POST", headers:{"Content-Type":"application/json","x-goog-api-key":key},
    body:JSON.stringify(body), signal:AbortSignal.timeout(300000)
  });
  if (!response.ok) throw Error("Gemini HTTP " + response.status);
  const data = await response.json();
  const video = data.steps?.filter(s => s.type === "model_output")
    .flatMap(s => s.content || []).find(c => c.type === "video" && c.mime_type === "video/mp4");
  const bytes = Buffer.from(video?.data || "", "base64");
  if (bytes.toString("ascii",4,8) !== "ftyp") throw Error("MP4を取得できません。課金状況を確認してください");
  writeFileSync(out, bytes, {flag:"wx"});
} else if (mode === "edit" && out && files.length) {
  // 生成素材または実画面録画の先頭5秒を使用。
  const base = files[1] || fileURLToPath(new URL("../admin/videos/"+id.slice(0,2)+".mp4", import.meta.url));
  const size = format === "16:9" ? "1280:720" : "720:1280";
  const graph = "[0:v]fps=24[base];[1:v]setpts=PTS-STARTPTS,fps=24,scale="+size+
    ":force_original_aspect_ratio=increase,crop="+size+",setsar=1,tpad=stop_mode=clone:stop_duration=5,trim=duration=5,setpts=PTS+"+
    shot[0]+"/TB[shot];[base][shot]overlay=eof_action=pass:enable='gte(t,"+shot[0]+")*lt(t,"+(shot[0]+5)+")'[v]";
  const result = spawnSync(process.env.FFMPEG || "ffmpeg", ["-n","-v","error","-i",base,"-i",files[0],"-filter_complex",graph,"-map","[v]","-an","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",out],{stdio:"inherit"});
  if (result.error || result.status !== 0) throw Error("映像の合成に失敗しました。ffmpeg と入出力を確認してください");
} else {
  throw Error("plan ID / generate ID 新規.mp4 / edit ID 新規.mp4 素材.mp4 [元動画.mp4]");
}
