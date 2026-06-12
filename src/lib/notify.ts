export function requestNotifyPermission(): void {
  if ("Notification" in window && Notification.permission === "default") {
    void Notification.requestPermission();
  }
}

export function notifyTimeUp(taskTitle: string): void {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const n = new Notification("Time's up — When Da?", {
      body: taskTitle,
      icon: "/icons/icon-192.png",
      tag: "whenda-timeup",
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Some platforms restrict page-created notifications; audio covers us.
  }
}
