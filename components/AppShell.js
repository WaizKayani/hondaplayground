"use client";

import { useRouter } from "next/navigation";
import Header from "./Header";
import { resetDemo } from "../lib/api";
import { saveSelectedStudentId } from "../lib/storage";

export default function AppShell({ children }) {
  const router = useRouter();

  async function handleResetDemo() {
    const confirmed = window.confirm(
      "Reset the shared demo? This restores the original projects, students, and Learning Lab sample for everyone using this server, including Sarah Chen's example membership on the manufacturing quality project. Other applications and learning activity will be cleared, and the selected profile in this browser will be cleared."
    );
    if (!confirmed) return;
    const result = await resetDemo();
    if (!result.ok) {
      window.alert(result.error);
      return;
    }
    saveSelectedStudentId(null);
    router.refresh();
    window.location.reload();
  }

  return (
    <>
      <Header
        onResetDemo={
          process.env.NEXT_PUBLIC_DISABLE_RESET === "true"
            ? null
            : handleResetDemo
        }
      />
      {children}
    </>
  );
}
