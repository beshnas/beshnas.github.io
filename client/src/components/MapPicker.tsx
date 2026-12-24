import { MapPin, Minus, Plus } from "lucide-react";

export type Coordinates = { latitude: number; longitude: number };

type MapPickerProps = {
  value: Coordinates;
  onChange?: (value: Coordinates) => void;
  readonly?: boolean;
};

const bounds = { minLat: 24, maxLat: 40, minLng: 44, maxLng: 64 };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function xFromLongitude(longitude: number) {
  return ((longitude - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 100;
}

function yFromLatitude(latitude: number) {
  return (1 - (latitude - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 100;
}

export default function MapPicker({ value, onChange, readonly = false }: MapPickerProps) {
  const pinLeft = clamp(xFromLongitude(value.longitude), 3, 97);
  const pinTop = clamp(yFromLatitude(value.latitude), 5, 95);

  const handleMapClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (readonly || !onChange) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    onChange({
      longitude: Number((bounds.minLng + x * (bounds.maxLng - bounds.minLng)).toFixed(6)),
      latitude: Number((bounds.maxLat - y * (bounds.maxLat - bounds.minLat)).toFixed(6)),
    });
  };

  return (
    <div className="space-y-3">
      <div
        className={`relative h-64 overflow-hidden rounded-[1.25rem] border-2 border-[#14213d]/10 bg-[#dce8df] ${readonly ? "" : "cursor-crosshair"}`}
        onClick={handleMapClick}
        role={readonly ? undefined : "application"}
        aria-label={readonly ? "نقشه موقعیت کسب‌وکار" : "برای انتخاب مکان روی نقشه کلیک کنید"}
      >
        <div className="absolute inset-0 opacity-70" style={{ backgroundImage: "linear-gradient(30deg, transparent 42%, #8db79b 43%, #8db79b 44%, transparent 45%), linear-gradient(140deg, transparent 47%, #b2c9b7 48%, #b2c9b7 49%, transparent 50%), linear-gradient(#fff8 1px, transparent 1px), linear-gradient(90deg, #fff8 1px, transparent 1px)", backgroundSize: "100% 100%, 100% 100%, 44px 44px, 44px 44px" }} />
        <div className="absolute left-[12%] top-[30%] text-[10px] font-black text-[#496956]">تبریز</div>
        <div className="absolute left-[46%] top-[55%] text-[10px] font-black text-[#496956]">تهران</div>
        <div className="absolute left-[22%] top-[76%] text-[10px] font-black text-[#496956]">اهواز</div>
        <div className="absolute left-[76%] top-[77%] text-[10px] font-black text-[#496956]">مشهد</div>
        <div className="absolute bottom-3 right-3 rounded-full bg-[#f8f6f0]/90 px-3 py-1 text-[10px] font-bold text-[#53606f] backdrop-blur-sm">ایران · برای انتخاب کلیک کنید</div>
        <div className="absolute left-3 top-3 flex flex-col overflow-hidden rounded-xl border border-[#14213d]/10 bg-[#f8f6f0]/90 shadow-sm backdrop-blur-sm">
          <button type="button" className="grid h-8 w-8 place-items-center text-[#14213d]" aria-label="بزرگ‌نمایی"><Plus size={15} /></button>
          <div className="h-px bg-[#14213d]/10" />
          <button type="button" className="grid h-8 w-8 place-items-center text-[#14213d]" aria-label="کوچک‌نمایی"><Minus size={15} /></button>
        </div>
        <div className="absolute -translate-x-1/2 -translate-y-full transition-all duration-200" style={{ left: `${pinLeft}%`, top: `${pinTop}%` }}>
          <MapPin className="fill-[#ff805d] text-[#14213d] drop-shadow-md" size={34} strokeWidth={2.4} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#14213d]/[0.04] px-3 py-2 text-xs text-[#53606f]">
        <span>عرض جغرافیایی: <b className="font-mono text-[#14213d]">{value.latitude.toFixed(6)}</b></span>
        <span>طول جغرافیایی: <b className="font-mono text-[#14213d]">{value.longitude.toFixed(6)}</b></span>
      </div>
    </div>
  );
}
