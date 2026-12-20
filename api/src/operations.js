// 管理画面と運営通知で同じ判定を使う。補充の実行中は上限まで仮予約される。
export function operationAlerts(cost, refill, now) {
  const day = new Date(now + 9 * 3600000).toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const current = cost.find(m => m.month === month);
  const alerts = [];
  if (current?.cap > 0 && current.yen >= current.cap * 0.9) {
    const level = current.yen >= current.cap ? 100 : 90;
    alerts.push({
      id: `cost-${month}-${level}`, group: "cost", period: month, level,
      title: "リピごち｜新着集めの費用",
      body: `今月の費用が上限の${level}%に達しました（目安 ${current.yen}円 / ${current.cap}円）。`,
      url: "admin/catalog.html#cost"
    });
  }
  if (refill?.day === day && now - Date.parse(refill.at) >= 2 * 3600000) {
    let body = "";
    if (!Object.hasOwn(refill, "reason")) body = "自動補充の開始から2時間以上、完了の記録がありません。";
    else if (refill.ai >= 10 && refill.added === 0) body = `今日の自動補充でAIを${refill.ai}回使い、追加は0品です。`;
    if (body) alerts.push({ id: `refill-${day}`, group: "refill", period: day, level: 1,
      title: "リピごち｜自動補充の確認", body, url: "admin/catalog.html#refill" });
  }
  return alerts;
}
