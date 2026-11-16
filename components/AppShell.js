"use client";

import { useRouter } from "next/navigation";
import Header from "./Header";
import { resetDemoData } from "../lib/storage";

export default function AppShell({ children }) {
  const router = useRouter();

  function handleResetDemo() {
    const confirmed = window.confirm(
      "Reset the demo? This restores the original projects, students, and Learning Lab sample, including Sarah Chen's example membership on the manufacturing quality project. Other applications in this browser will be cleared."
    );
    if (!confirmed) return;
    resetDemoData();
    router.refresh();
    window.location.reload();
  }

  return (
    <>
      <Header onResetDemo={handleResetDemo} />
      {children}
    </>
  );
}
