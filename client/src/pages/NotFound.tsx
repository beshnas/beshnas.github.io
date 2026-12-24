import { useEffect } from "react";
import { useLocation } from "wouter";

// Hosting answers this path with HTTP 404 while still serving the app.
const NOT_FOUND_PATH = "/404";

// Render for unknown routes and for items the server confirmed missing (e.g. `/page/:id`).
// The redirect is irreversible: never render while loading, on other errors, or before auth resolves.
export default function NotFound() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);

    // Full-page navigation: a client-side route change sends no request, so no 404 status.
    if (window.location.pathname.replace(/\/$/, "") !== NOT_FOUND_PATH) {
      window.location.replace(NOT_FOUND_PATH);
    }

    return () => robots.remove();
  }, []);

  const handleGoHome = () => {
    setLocation("/");
  };

  return <div className="grid min-h-screen place-items-center bg-[#f8f6f0] px-4 text-center text-[#14213d]"><div><p className="text-7xl font-black tracking-[-.08em]">۴۰۴</p><h1 className="mt-4 text-2xl font-black">این صفحه در نقشه نیست.</h1><p className="mt-3 text-[#6d7781]">به خانه برگرد و از یک مسیر دیگر شروع کن.</p><button type="button" onClick={handleGoHome} className="mt-7 rounded-2xl bg-[#14213d] px-5 py-3 font-black text-[#d2f34b]">بازگشت به بشناس</button></div></div>;
}
