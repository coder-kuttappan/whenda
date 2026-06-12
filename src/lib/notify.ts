export function requestNotifyPermission(): void {
  if ("Notification" in window && Notification.permission === "default") {
    void Notification.requestPermission();
  }
}

export function notify(title: string, body: string, tag = "whenda"): void {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const n = new Notification(title, { body, icon: "/icons/icon-192.png", tag });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Some platforms restrict page-created notifications; audio covers us.
  }
}

export function notifyTimeUp(taskTitle: string): void {
  notify("Time's up — When Da?", taskTitle, "whenda-timeup");
}
