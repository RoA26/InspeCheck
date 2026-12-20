"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    ) || window.innerWidth < 768;

    if (isMobile) {
      router.replace("/movil/homeMovil");
    }
  }, [router]);

  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Welcome to the Home Page</h1>
      <p className="text-gray-500 mt-2">This is the main content of the home page.</p>
    </main>
  );
}